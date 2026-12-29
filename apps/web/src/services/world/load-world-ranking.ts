import {
  aggregateWorldRanking,
  WORLD_RANKING_LIMIT,
} from "@tibiarise/database";
import {
  closedSnapshotDateKey,
  type RankingPeriod as Period,
  rankingKeys,
  rankingMaxSpan,
  rankingWindow,
} from "@tibiarise/shared";
import { prisma } from "@/lib/db";
import {
  ALL_WORLDS,
  type ByWorldFilter,
  type ExperienceByWorld,
  type PlayerExperienceByWorld,
} from "@/models/experience-by-world.model";
import { characterImageUrl } from "@/services/character-images/storage";

type RankedRow = {
  characterId: string;
  characterName: string;
  vocation: string | null;
  world: string;
  experienceGained: bigint;
  level: number;
};

type Photo = { id: string; url: string | null };

/**
 * Newest closed cycle that has snapshots for the world. Usually the latest
 * server save, but a world whose fetch failed keeps showing its last good
 * cycle instead of an empty ranking.
 */
async function latestClosedKey(world: string): Promise<string | null> {
  const [row] = await prisma.$queryRaw<{ key: string | null }[]>`
    SELECT MAX("dateKey") AS key FROM "DailyExperience"
    WHERE world = ${world} AND "dateKey" <= ${closedSnapshotDateKey()}
  `;
  return row?.key ?? null;
}

/**
 * Visible avatars, read live (100 rows by unique key) so a new photo does not
 * have to wait for the next ranking job.
 */
async function avatarsOf(characterIds: string[]): Promise<Map<string, Photo>> {
  if (characterIds.length === 0) return new Map();
  const images = await prisma.characterImage.findMany({
    where: {
      characterId: { in: characterIds },
      kind: "avatar",
      status: "visible",
    },
    select: { id: true, url: true, characterId: true },
  });
  return new Map(images.map((image) => [image.characterId, image]));
}

async function buildRanking(
  world: string,
  period: Period,
  toKey: string,
  rows: RankedRow[],
  updatedAt: Date | null,
): Promise<ExperienceByWorld> {
  const { startDate, endDate } = rankingWindow(period, toKey);
  const photos = await avatarsOf(rows.map((row) => row.characterId));
  const hours = (endDate.getTime() - startDate.getTime()) / 3_600_000;
  const topGainers: PlayerExperienceByWorld[] = rows.map((row) => {
    const experienceGained = Number(row.experienceGained);
    const photo = photos.get(row.characterId);
    return {
      characterId: row.characterId,
      characterName: row.characterName,
      level: row.level,
      vocation: row.vocation ?? "",
      world: row.world,
      experienceGained,
      // Averaged over the whole window, not over hours actually hunted.
      experiencePerHour: Math.round(experienceGained / hours),
      percentageGain: 0,
      photoUrl: photo ? characterImageUrl(photo) : null,
    };
  });

  return {
    world,
    period: {
      type: period as unknown as ByWorldFilter,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    },
    topGainers,
    updatedAt: updatedAt?.toISOString() ?? null,
  };
}

/**
 * The ranking the `rankings` cron job stored after the last server save, or
 * null when it has not run for this world and period yet (a deploy before the
 * first run). An empty ranking is still a stored one.
 */
async function readStoredRanking(
  world: string,
  period: Period,
): Promise<ExperienceByWorld | null> {
  const stored = await prisma.$transaction(
    async (tx) => {
      const run = await tx.worldRankingRun.findUnique({
        where: { world_period: { world, period } },
      });
      if (!run) return null;
      const rows = await tx.worldRanking.findMany({
        where: { world, period },
        orderBy: { rank: "asc" },
      });
      return { run, rows };
    },
    // One snapshot for both reads, so a job replacing the rows in between
    // cannot hand us a mix.
    { isolationLevel: "RepeatableRead" },
  );
  if (!stored) return null;
  return buildRanking(
    world,
    period,
    stored.run.toKey,
    stored.rows.map((row) => ({ ...row, world })),
    stored.run.sourceUpdatedAt,
  );
}

/** The aggregate over DailyExperience. Only a fallback now: it is the heavy one. */
async function queryLiveRanking(
  world: string,
  period: Period,
  toKey: string,
): Promise<ExperienceByWorld> {
  const { fromKey } = rankingKeys(period, toKey);
  const { rows, sourceUpdatedAt } = await prisma.$transaction((tx) =>
    aggregateWorldRanking(tx, {
      world,
      fromKey,
      toKey,
      maxSpan: rankingMaxSpan(period as Period),
    }),
  );
  return buildRanking(world, period, toKey, rows, sourceUpdatedAt);
}

export async function loadWorldRanking(
  world: string,
  period: Period,
): Promise<ExperienceByWorld> {
  const stored = await readStoredRanking(world, period);
  if (stored) return stored;
  const toKey = (await latestClosedKey(world)) ?? closedSnapshotDateKey();
  return queryLiveRanking(world, period, toKey);
}

/**
 * Top gainers across every world, merged from the stored rankings: each world
 * keeps its own top 100, so the overall top 100 is always among them. Worlds
 * still on an older cycle than the newest one stay out, or two different days
 * would compete.
 */
export async function loadAllWorldsRanking(
  period: Period,
): Promise<ExperienceByWorld> {
  const stored = await prisma.$transaction(
    async (tx) => {
      const newest = await tx.worldRankingRun.findFirst({
        where: { period },
        orderBy: { toKey: "desc" },
        select: { toKey: true },
      });
      if (!newest) return null;
      const runs = await tx.worldRankingRun.findMany({
        where: { period, toKey: newest.toKey },
        select: { world: true, sourceUpdatedAt: true },
      });
      const rows = await tx.worldRanking.findMany({
        where: { period, world: { in: runs.map((run) => run.world) } },
        orderBy: [{ experienceGained: "desc" }, { characterId: "asc" }],
        take: WORLD_RANKING_LIMIT,
      });
      return { toKey: newest.toKey, runs, rows };
    },
    { isolationLevel: "RepeatableRead" },
  );
  const updates = (stored?.runs ?? []).flatMap((run) =>
    run.sourceUpdatedAt ? [run.sourceUpdatedAt.getTime()] : [],
  );
  return buildRanking(
    ALL_WORLDS,
    period,
    stored?.toKey ?? closedSnapshotDateKey(),
    stored?.rows ?? [],
    updates.length ? new Date(Math.max(...updates)) : null,
  );
}
