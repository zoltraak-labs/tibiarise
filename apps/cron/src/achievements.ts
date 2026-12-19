import { prisma } from "@tibiarise/database";
import "dotenv/config";
import {
  BADGE_ORDER,
  type BadgeId,
  type BadgeTier,
  badgeCategory,
  COHORT_WIDEN_STEPS,
  COLLECTION_TIERS,
  type CollectionBadgeId,
  capTierByTrackedDays,
  type DayXp,
  getFrameTier,
  MIN_COHORT_SIZE,
  type PvpFamily,
  performanceMetrics,
  tierForPercentile,
  tierForValue,
  tierRank,
} from "@tibiarise/shared";
import { advanceCounters } from "./lib/achievement-counters";
import { settleCharacterWrites } from "./lib/character-writes";
import { rankWithWidening } from "./lib/percentile-cohorts";
import { loadWorldFamilies, syncWorlds } from "./lib/worlds";

const CHARACTER_BATCH = 300;
/** Progress line for long runs: the job is otherwise silent until it ends. */
function logProgress(step: string, detail: string) {
  console.log(`[achievements ${new Date().toISOString()}] ${step}: ${detail}`);
}

function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}min ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}min`;
}

const PERFORMANCE_IDS = ["predador", "ascensao", "elite"] as const;

export interface AchievementsOptions {
  /** Recount everything from scratch; the one time a tier may fall. */
  backfill?: boolean;
}

interface Stored {
  tier: BadgeTier;
  bestValue: number;
  bestAt: Date | null;
  percentile: number | null;
  unlockedAt: Date | null;
}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

async function charactersWithNewDays(backfill: boolean): Promise<string[]> {
  if (backfill) {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT DISTINCT d."characterId" AS id FROM "DailyExperience" d`;
    return rows.map((row) => row.id);
  }
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT DISTINCT d."characterId" AS id
    FROM "DailyExperience" d
    JOIN "Character" c ON c.id = d."characterId"
    WHERE c."achievementsCursor" IS NULL
       OR COALESCE(d."dateKey", left(d."date", 10)) > c."achievementsCursor"`;
  return rows.map((row) => row.id);
}

async function processBatch(
  ids: string[],
  families: Map<string, PvpFamily>,
  options: AchievementsOptions,
): Promise<number> {
  const [characters, rows, hunts, profits, party] = await Promise.all([
    prisma.character.findMany({
      where: { id: { in: ids } },
      include: { achievements: true },
    }),
    prisma.dailyExperience.findMany({
      where: { characterId: { in: ids } },
      select: {
        characterId: true,
        dateKey: true,
        date: true,
        xpGained: true,
        world: true,
        level: true,
      },
    }),
    prisma.profitEntry.findMany({
      where: { characterId: { in: ids }, xpGained: { not: null } },
      select: {
        characterId: true,
        huntDate: true,
        huntDuration: true,
        xpGained: true,
      },
    }),
    prisma.profitEntry.groupBy({
      by: ["characterId"],
      where: { characterId: { in: ids } },
      _sum: { netProfit: true },
    }),
    prisma.$queryRaw<{ characterId: string; sessions: bigint }[]>`
      SELECT pm."characterId", count(hs.id) AS sessions
      FROM "PartyMember" pm
      JOIN "HuntSession" hs ON hs."partyId" = pm."partyId"
      WHERE pm."characterId" = ANY(${ids})
      GROUP BY pm."characterId"`,
  ]);

  const daysBy = new Map<
    string,
    { dateKey: string; xp: number; world: string; level: number }[]
  >();
  for (const row of rows) {
    const list = daysBy.get(row.characterId) ?? [];
    list.push({
      dateKey: row.dateKey ?? row.date.slice(0, 10),
      xp: Number(row.xpGained),
      world: row.world,
      level: row.level,
    });
    daysBy.set(row.characterId, list);
  }
  const huntsBy = new Map<
    string,
    { date: string; xp: number; minutes: number }[]
  >();
  for (const hunt of hunts) {
    const list = huntsBy.get(hunt.characterId) ?? [];
    list.push({
      date: hunt.huntDate.toISOString(),
      xp: Number(hunt.xpGained),
      minutes: hunt.huntDuration ?? 0,
    });
    huntsBy.set(hunt.characterId, list);
  }
  const profitBy = new Map(
    profits.map((row) => [row.characterId, Number(row._sum.netProfit ?? 0)]),
  );
  const partyBy = new Map(
    party.map((row) => [row.characterId, Number(row.sessions)]),
  );
  const now = new Date();

  for (const character of characters) {
    const days = (daysBy.get(character.id) ?? []).sort((a, b) =>
      a.dateKey.localeCompare(b.dateKey),
    );
    const counters = advanceCounters(
      {
        activeDays: options.backfill ? 0 : character.activeDays,
        bestStreak: options.backfill ? 0 : character.bestStreak,
        trackedDays: options.backfill ? 0 : character.trackedDays,
        cursor: options.backfill ? null : character.achievementsCursor,
        createdAt: character.createdAt,
        days: days.map((day) => ({
          dateKey: day.dateKey,
          xpGained: day.xp,
          level: day.level,
        })),
      },
      { backfill: options.backfill, now },
    );

    const stored = new Map<string, Stored>(
      options.backfill
        ? []
        : character.achievements.map((row) => [
            row.badgeId,
            {
              tier: row.tier as BadgeTier,
              bestValue: Number(row.bestValue),
              bestAt: row.bestAt,
              percentile: row.percentile,
              unlockedAt: row.unlockedAt,
            },
          ]),
    );

    const collection: Record<CollectionBadgeId, number> = {
      a_grande_conta: Number(character.experience),
      presenca: counters.activeDays,
      sem_intervalo: counters.bestStreak,
      cacador_de_ouro: Math.max(0, profitBy.get(character.id) ?? 0),
      forca_do_grupo: partyBy.get(character.id) ?? 0,
    };

    const family = families.get(character.world) ?? "regular";
    const dayXp: DayXp[] = days.map((day) => ({
      date: day.dateKey,
      xp: day.xp,
      world: day.world,
    }));
    const metrics = performanceMetrics({
      days: dayXp,
      hunts: huntsBy.get(character.id) ?? [],
      family,
      familyOfWorld: (world) => families.get(world) ?? "regular",
    });

    const writes: Promise<unknown>[] = [];
    const save = (
      id: BadgeId,
      value: number,
      at: string | null,
      tier: BadgeTier,
      meta: Record<string, unknown> | null,
    ) => {
      const previous = stored.get(id);
      const bestValue = Math.max(previous?.bestValue ?? 0, value);
      const improved = value >= (previous?.bestValue ?? 0);
      const nextTier =
        previous && tierRank(previous.tier) > tierRank(tier)
          ? previous.tier
          : tier;
      const data = {
        tier: nextTier,
        bestValue,
        bestAt: improved && at ? new Date(at) : (previous?.bestAt ?? null),
        unlockedAt: previous?.unlockedAt ?? (nextTier !== "none" ? now : null),
        ...(nextTier !== previous?.tier && nextTier !== "none"
          ? { unlockedAt: now }
          : {}),
        meta: meta === null ? undefined : (meta as object),
      };
      writes.push(
        prisma.characterAchievement.upsert({
          where: {
            characterId_badgeId: { characterId: character.id, badgeId: id },
          },
          create: { characterId: character.id, badgeId: id, ...data },
          update: data,
        }),
      );
    };

    for (const id of BADGE_ORDER) {
      if (badgeCategory(id) === "colecao") {
        const value = collection[id as CollectionBadgeId];
        const tier = capTierByTrackedDays(
          tierForValue(value, COLLECTION_TIERS[id as CollectionBadgeId]),
          counters.trackedDays,
        );
        save(id, value, now.toISOString(), tier, null);
      }
    }
    save("predador", metrics.predador.value, metrics.predador.at, "none", {
      lock: null,
      family,
    });
    save("ascensao", metrics.ascensao.value, metrics.ascensao.at, "none", {
      lock: null,
      family,
    });
    if (metrics.elite) {
      save("elite", metrics.elite.best.value, metrics.elite.best.at, "none", {
        lock: null,
        family,
        current: metrics.elite.current,
      });
    } else {
      save("elite", 0, null, "none", {
        lock: "need_hunts",
        missing: Math.max(0, 10 - metrics.huntsWithXp),
        family,
      });
    }

    writes.push(
      prisma.character.update({
        where: { id: character.id },
        data: {
          activeDays: counters.activeDays,
          bestStreak: counters.bestStreak,
          trackedDays: counters.trackedDays,
          achievementsCursor: counters.cursor,
        },
      }),
    );
    if (!(await settleCharacterWrites(writes))) {
      logProgress(
        "count",
        `character ${character.id} deleted mid-run, skipped`,
      );
    }
  }
  return characters.length;
}

/**
 * Percentile of each performance best mark inside its cohort: same PvP and
 * vocation family, level within ±10% of the character's own level. A cohort
 * under MIN_COHORT_SIZE is widened first (level band, then every vocation). SQL loads
 * one row per mark; the ranking is a sliding window per group, never a
 * pairwise join (that join filled the database temp disk).
 */
async function applyPercentiles(): Promise<number> {
  const marks = await prisma.$queryRaw<
    {
      characterId: string;
      badgeId: string;
      group: string;
      wideGroup: string;
      level: number;
      value: number;
      trackedDays: number;
    }[]
  >`
    SELECT "characterId", "badgeId", "badgeId" || '|' || family || '|' || voc AS "group",
           "badgeId" || '|' || family AS "wideGroup",
           level, v AS value, "trackedDays"
    FROM (
      SELECT ca."characterId", ca."badgeId", ca."bestValue"::float8 AS v,
             c.level, c."trackedDays",
             COALESCE(w.family, 'regular') AS family,
             CASE
               WHEN lower(c.vocation) LIKE '%knight%' THEN 'knight'
               WHEN lower(c.vocation) LIKE '%paladin%' THEN 'paladin'
               WHEN lower(c.vocation) LIKE '%sorcerer%' THEN 'sorcerer'
               WHEN lower(c.vocation) LIKE '%druid%' THEN 'druid'
               WHEN lower(c.vocation) LIKE '%monk%' THEN 'monk'
             END AS voc
      FROM "CharacterAchievement" ca
      JOIN "Character" c ON c.id = ca."characterId"
      LEFT JOIN "World" w ON w.name = c.world
      WHERE ca."badgeId" IN ('predador', 'ascensao', 'elite') AND ca."bestValue" > 0
    ) base
    WHERE voc IS NOT NULL`;
  const ranks = rankWithWidening(marks, COHORT_WIDEN_STEPS, MIN_COHORT_SIZE);
  const rows = marks.map((mark, index) => ({ ...mark, ...ranks[index] }));

  const stored = new Map<string, Stored>();
  const current = await prisma.characterAchievement.findMany({
    where: { badgeId: { in: [...PERFORMANCE_IDS] } },
    select: {
      characterId: true,
      badgeId: true,
      tier: true,
      percentile: true,
      bestAt: true,
      bestValue: true,
      unlockedAt: true,
      cohortSize: true,
      meta: true,
    },
  });
  const snapshot = new Map<string, string>();
  for (const row of current) {
    snapshot.set(
      `${row.characterId}:${row.badgeId}`,
      `${row.cohortSize}|${JSON.stringify(row.meta ?? null)}`,
    );
    stored.set(`${row.characterId}:${row.badgeId}`, {
      tier: row.tier as BadgeTier,
      bestValue: Number(row.bestValue),
      bestAt: row.bestAt,
      percentile: row.percentile,
      unlockedAt: row.unlockedAt,
    });
  }

  let changed = 0;
  const now = new Date();
  logProgress("percentiles", `${rows.length} marks ranked, saving`);
  let saved = 0;
  for (const group of chunks(rows, 500)) {
    saved += group.length;
    if (saved % 20_000 < 500) {
      logProgress("percentiles", `${saved}/${rows.length} saved`);
    }
    await Promise.all(
      group.map((row) => {
        const previous = stored.get(`${row.characterId}:${row.badgeId}`);
        const small = row.cohort < MIN_COHORT_SIZE;
        const percentile = (row.greater + 1) / row.cohort;
        const tier = small
          ? "none"
          : capTierByTrackedDays(
              tierForPercentile(percentile),
              row.trackedDays,
            );
        const better =
          !small &&
          (tierRank(tier) > tierRank(previous?.tier ?? "none") ||
            (tierRank(tier) === tierRank(previous?.tier ?? "none") &&
              tier !== "none" &&
              (previous?.percentile == null ||
                percentile < previous.percentile)));
        changed += better ? 1 : 0;
        // Only a widened cohort carries the key, so the narrow ones keep
        // the meta they already have and are not rewritten.
        const widened =
          row.bandPct !== 10 || row.anyVocation
            ? { band: row.bandPct, anyVocation: row.anyVocation }
            : undefined;
        const meta = {
          lock: small ? "small_cohort" : null,
          currentPercentile: small ? null : percentile,
          ...(widened && !small ? { widened } : {}),
        };
        // Nothing moved for this character: skip the write.
        if (
          !better &&
          snapshot.get(`${row.characterId}:${row.badgeId}`) ===
            `${row.cohort}|${JSON.stringify(meta)}`
        ) {
          return Promise.resolve(null);
        }
        return prisma.characterAchievement.update({
          where: {
            characterId_badgeId: {
              characterId: row.characterId,
              badgeId: row.badgeId,
            },
          },
          data: {
            cohortSize: row.cohort,
            meta,
            ...(better
              ? {
                  tier,
                  percentile,
                  unlockedAt:
                    tierRank(tier) > tierRank(previous?.tier ?? "none")
                      ? now
                      : previous?.unlockedAt,
                }
              : {}),
          },
        });
      }),
    );
  }
  return changed;
}

/** Frame of every character whose achievements moved in this run. */
async function refreshFrames(since: Date): Promise<number> {
  const touched = await prisma.characterAchievement.findMany({
    where: { updatedAt: { gte: since } },
    select: { characterId: true },
    distinct: ["characterId"],
  });
  let updated = 0;
  let checked = 0;
  logProgress("frames", `${touched.length} characters to check`);
  for (const group of chunks(
    touched.map((row) => row.characterId),
    CHARACTER_BATCH,
  )) {
    checked += group.length;
    if (checked % (CHARACTER_BATCH * 20) < CHARACTER_BATCH) {
      logProgress("frames", `${checked}/${touched.length} checked`);
    }
    const characters = await prisma.character.findMany({
      where: { id: { in: group } },
      select: {
        id: true,
        frameTier: true,
        user: { select: { showProfitOnHome: true } },
        achievements: { select: { badgeId: true, tier: true } },
      },
    });
    for (const character of characters) {
      const showProfit = character.user?.showProfitOnHome ?? false;
      const frame = getFrameTier(
        character.achievements.map((row) => ({
          id: row.badgeId as BadgeId,
          tier: row.tier as BadgeTier,
          category: badgeCategory(row.badgeId as BadgeId),
          hidden: row.badgeId === "cacador_de_ouro" && !showProfit,
        })),
      );
      if (frame !== (character.frameTier ?? "none")) {
        await prisma.character.update({
          where: { id: character.id },
          data: { frameTier: frame },
        });
        updated++;
      }
    }
  }
  return updated;
}

const TIERS: BadgeTier[] = [
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];

/** Share of characters at or above each tier, per achievement and frame. */
async function refreshRarity(): Promise<void> {
  const total = await prisma.character.count({
    where: { trackedDays: { gt: 0 } },
  });
  const badgeRows = await prisma.characterAchievement.groupBy({
    by: ["badgeId", "tier"],
    where: { character: { trackedDays: { gt: 0 } } },
    _count: true,
  });
  const frameRows = await prisma.character.groupBy({
    by: ["frameTier"],
    where: { trackedDays: { gt: 0 } },
    _count: true,
  });

  const entries: {
    kind: string;
    key: string;
    tier: string;
    characters: number;
    total: number;
    percent: number;
  }[] = [];
  const cumulate = (kind: string, key: string, counts: Map<string, number>) => {
    for (const tier of TIERS) {
      const characters = TIERS.filter(
        (t) => tierRank(t) >= tierRank(tier),
      ).reduce((sum, t) => sum + (counts.get(t) ?? 0), 0);
      entries.push({
        kind,
        key,
        tier,
        characters,
        total,
        percent: total > 0 ? characters / total : 0,
      });
    }
  };
  for (const id of BADGE_ORDER) {
    cumulate(
      "badge",
      id,
      new Map(
        badgeRows
          .filter((row) => row.badgeId === id)
          .map((row) => [row.tier, row._count] as const),
      ),
    );
  }
  cumulate(
    "frame",
    "frame",
    new Map(
      frameRows.map((row) => [row.frameTier ?? "none", row._count] as const),
    ),
  );

  await prisma.$transaction([
    prisma.achievementRarity.deleteMany({}),
    prisma.achievementRarity.createMany({ data: entries }),
  ]);
}

/**
 * Counts the server saves no one counted yet and saves the collection and
 * performance marks. Cheap when nothing is new, so `cleanup` runs it before
 * deleting old days: no server save is dropped uncounted.
 */
export async function countNewDays(
  options: AchievementsOptions = {},
): Promise<number> {
  const families = await loadWorldFamilies();
  if (options.backfill) {
    // The one run where a tier may fall: marks restart from the data we have.
    await prisma.characterAchievement.deleteMany({});
  }
  logProgress("count", "listing characters with new server saves");
  const ids = await charactersWithNewDays(Boolean(options.backfill));
  logProgress("count", `${ids.length} characters to count`);
  const startedAt = Date.now();
  let processed = 0;
  let lastLogged = 0;
  for (const group of chunks(ids, CHARACTER_BATCH)) {
    processed += await processBatch(group, families, options);
    // One line every ~10 batches (3,000 characters) and at the end.
    if (
      processed - lastLogged >= CHARACTER_BATCH * 10 ||
      processed === ids.length
    ) {
      lastLogged = processed;
      const elapsed = Date.now() - startedAt;
      const remaining = ids.length - processed;
      const eta = processed > 0 ? (elapsed / processed) * remaining : 0;
      logProgress(
        "count",
        `${processed}/${ids.length} (${((processed / (ids.length || 1)) * 100).toFixed(1)}%), ${formatDuration(elapsed)} elapsed, ~${formatDuration(eta)} left`,
      );
    }
  }
  return processed;
}

export async function runAchievements(
  options: AchievementsOptions = {},
): Promise<{
  success: boolean;
  message: string;
  executionTime: number;
  charactersProcessed: number;
  worldsSynced: number;
  tiersRaised: number;
  framesUpdated: number;
}> {
  const startedAt = new Date();
  const start = Date.now();
  console.log(
    `Starting achievements job (backfill=${Boolean(options.backfill)})`,
  );

  let worldsSynced = 0;
  try {
    worldsSynced = await syncWorlds();
  } catch (error) {
    console.warn("World sync failed, using stored worlds", error);
  }
  const charactersProcessed = await countNewDays(options);

  logProgress("percentiles", "ranking performance marks inside each cohort");
  const tiersRaised = await applyPercentiles();
  logProgress("percentiles", `${tiersRaised} tiers raised`);
  logProgress("frames", "updating profile frames");
  const framesUpdated = await refreshFrames(startedAt);
  logProgress("frames", `${framesUpdated} frames updated`);
  logProgress("rarity", "rebuilding rarity percentages");
  await refreshRarity();

  const executionTime = (Date.now() - start) / 1000;
  const message = `Achievements: ${charactersProcessed} characters, ${tiersRaised} performance tiers raised, ${framesUpdated} frames updated, ${worldsSynced} worlds synced in ${executionTime.toFixed(1)}s`;
  console.log(message);
  return {
    success: true,
    message,
    executionTime,
    charactersProcessed,
    worldsSynced,
    tiersRaised,
    framesUpdated,
  };
}
