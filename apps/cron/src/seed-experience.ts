import { prisma } from "@tibiarise/database";
import "dotenv/config";
import { streakFromHistory, tibiaDataEndpoint } from "@tibiarise/shared";
import { loadByName } from "./lib/character-name-lookup";
import {
  classifyWorldFetch,
  fetchPagesWithRetry,
  type HighscoreObservation,
  observedAtFrom,
  type PageFetchFailure,
  planSnapshot,
  priorNeedingStreak,
  type SnapshotFields,
  type SnapshotPlan,
  type StoredSnapshot,
} from "./lib/experience-ingest";
import { notifyCanonicalCharacters } from "./lib/indexnow";
import {
  classifyRequestError,
  type RequestFailure,
} from "./lib/request-failure";
import {
  HttpResponseError,
  isRetryableRequestError,
  RequestScheduler,
  retryDelayMilliseconds,
} from "./lib/request-policy";
import { resolveSeedWorlds } from "./lib/seed-worlds";
import { clearBrokenStreaks } from "./lib/streaks";
import { revalidateWebCharacters } from "./lib/web-revalidate";
import {
  closingKey,
  completeClosingSeed,
  computeWeeklyRange,
} from "./weekly-range";

const rangeEnabled = () => process.env.RANGE_ENABLED === "true";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v5";

function positiveInteger(name: string, fallback: number): number {
  const configured = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(configured) && configured > 0 ? configured : fallback;
}

function nonNegativeInteger(name: string, fallback: number): number {
  const configured = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(configured) && configured >= 0 ? configured : fallback;
}

const DATABASE_INSERT_BATCH_SIZE = positiveInteger(
  "DATABASE_INSERT_BATCH_SIZE",
  500,
);
const HIGHSCORE_PAGE_COUNT = positiveInteger("HIGHSCORE_PAGE_COUNT", 20);
const HIGHSCORE_PAGES_PER_BATCH = positiveInteger(
  "HIGHSCORE_PAGES_PER_BATCH",
  5,
);
const HIGHSCORE_FAILED_PAGE_RETRIES = nonNegativeInteger(
  "HIGHSCORE_FAILED_PAGE_RETRIES",
  1,
);
const WORLD_PROCESSING_CONCURRENCY = positiveInteger(
  "WORLD_PROCESSING_CONCURRENCY",
  2,
);
const API_REQUEST_CONCURRENCY = positiveInteger("API_REQUEST_CONCURRENCY", 2);
const API_MIN_REQUEST_INTERVAL_MS = positiveInteger(
  "API_MIN_REQUEST_INTERVAL_MS",
  300,
);
const API_REQUEST_TIMEOUT_MS = positiveInteger(
  "API_REQUEST_TIMEOUT_MS",
  15_000,
);
const API_MAX_RETRIES = positiveInteger("API_MAX_RETRIES", 3);
const API_RETRY_BASE_DELAY_MS = positiveInteger(
  "API_RETRY_BASE_DELAY_MS",
  1_000,
);
const API_RETRY_MAX_DELAY_MS = positiveInteger(
  "API_RETRY_MAX_DELAY_MS",
  15_000,
);

interface HighscoreList {
  level: number;
  name: string;
  rank: number;
  title: string;
  value: number;
  vocation: string;
  world: string;
}

interface Highscores {
  highscores: {
    category: string;
    highscore_age: number;
    highscore_list: HighscoreList[];
    vocation: string;
    world: string;
  };
  information?: { timestamp?: string };
}

/** A highscore row plus the moment tibia.com produced its page. */
interface HighscoreEntry extends HighscoreList {
  observedAt: Date;
}

interface WorldsApiResponse {
  worlds: {
    regular_worlds: { name: string }[];
  };
}

// The /character response nests the character one level down:
// { character: { character: { name, former_names, ... } } }.
interface TibiaDataCharacterResponse {
  character: {
    character: {
      name: string;
      former_names?: string[];
      former_worlds?: string[];
    };
  };
}

const PAGE_FAILURE_REPORT_LIMIT = 40;

export type SeedPageFailure = {
  world: string;
  page: number;
  kind: RequestFailure["kind"];
  status?: number;
};

interface ProcessingStats {
  closingKeys: (string | undefined)[];
  rangeWriteFailed: boolean;
  worldsProcessed: number;
  worldsPartial: number;
  worldsTotal: number;
  worldsFailed: number;
  failedPagesCount: number;
  charactersCreated: number;
  charactersUpdated: number;
  dailyExperiencesCreated: number;
  dailyExperiencesUpdated: number;
  staleObservationsSkipped: number;
  legacyStreaksRecovered: number;
  brokenStreaksCleared: number;
  errors: Array<{ world: string; error: string }>;
  partialWorlds: string[];
  failedWorlds: string[];
  pageFailures: SeedPageFailure[];
  pageFailuresTruncated: boolean;
  startTime: number;
}

function recordPageFailure(
  stats: ProcessingStats,
  failure: SeedPageFailure,
): void {
  if (stats.pageFailures.length >= PAGE_FAILURE_REPORT_LIMIT) {
    stats.pageFailuresTruncated = true;
    return;
  }
  stats.pageFailures.push(failure);
}

function chunk<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// Retry helper with exponential backoff
async function fetchWithRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    initialDelay?: number;
    maxDelay?: number;
    context?: string;
  } = {},
): Promise<{ value: T } | { error: unknown }> {
  const {
    maxRetries = API_MAX_RETRIES,
    initialDelay = API_RETRY_BASE_DELAY_MS,
    maxDelay = API_RETRY_MAX_DELAY_MS,
    context = "Request",
  } = options;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return { value: await fn() };
    } catch (error) {
      if (attempt === maxRetries || !isRetryableRequestError(error)) {
        console.error(
          `${context} failed after ${attempt + 1} attempt(s):`,
          error instanceof Error ? error.message : error,
        );
        return { error };
      }

      const delay = retryDelayMilliseconds({
        attempt,
        baseDelayMs: initialDelay,
        maxDelayMs: maxDelay,
        retryAfter:
          error instanceof HttpResponseError ? error.retryAfter : undefined,
      });

      console.warn(
        `${context} failed - retry ${attempt + 1}/${maxRetries} after ${delay}ms`,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return { error: new Error("Request failed") };
}

const apiScheduler = new RequestScheduler(
  API_REQUEST_CONCURRENCY,
  API_MIN_REQUEST_INTERVAL_MS,
);

async function fetchHighscorePage(
  page: number,
  world: string,
): Promise<HighscoreEntry[] | PageFetchFailure> {
  const result = await fetchWithRetry(
    async () => {
      const response = await apiScheduler.run(() =>
        fetch(tibiaDataEndpoint.highscores(world, page, TIBIA_DATA_API_URL), {
          signal: AbortSignal.timeout(API_REQUEST_TIMEOUT_MS),
        }),
      );

      if (!response.ok) {
        throw new HttpResponseError({
          status: response.status,
          statusText: response.statusText,
          retryAfter: response.headers.get("retry-after"),
        });
      }

      const data = (await response.json()) as Highscores;
      const observedAt = observedAtFrom({
        fetchedAt: data.information?.timestamp,
        highscoreAgeMinutes: data.highscores.highscore_age,
        now: new Date(),
      });
      return data.highscores.highscore_list.map((entry) => ({
        ...entry,
        observedAt,
      }));
    },
    { context: `Fetch highscore page ${page} for ${world}` },
  );

  if ("value" in result) return result.value;
  return { failed: true, failure: classifyRequestError(result.error) };
}

async function fetchCharacterDetails(
  name: string,
): Promise<TibiaDataCharacterResponse | null> {
  const result = await fetchWithRetry(
    async () => {
      const response = await apiScheduler.run(() =>
        fetch(tibiaDataEndpoint.character(name, TIBIA_DATA_API_URL), {
          signal: AbortSignal.timeout(API_REQUEST_TIMEOUT_MS),
        }),
      );

      if (!response.ok) {
        throw new HttpResponseError({
          status: response.status,
          statusText: response.statusText,
          retryAfter: response.headers.get("retry-after"),
        });
      }

      return (await response.json()) as TibiaDataCharacterResponse;
    },
    { context: `Fetch details for ${name}` },
  );

  return "value" in result ? result.value : null;
}

async function getAllWorlds(): Promise<{
  worlds: string[];
  error?: RequestFailure;
}> {
  const result = await fetchWithRetry(
    async () => {
      const response = await apiScheduler.run(() =>
        fetch(tibiaDataEndpoint.worlds(TIBIA_DATA_API_URL), {
          signal: AbortSignal.timeout(API_REQUEST_TIMEOUT_MS),
        }),
      );

      if (!response.ok) {
        throw new HttpResponseError({
          status: response.status,
          statusText: response.statusText,
          retryAfter: response.headers.get("retry-after"),
        });
      }

      const data = (await response.json()) as WorldsApiResponse;
      return data.worlds.regular_worlds.map((world) => world.name);
    },
    { context: "Fetch worlds list" },
  );

  if ("value" in result) return { worlds: result.value };
  return { worlds: [], error: classifyRequestError(result.error) };
}

async function loadWorldsFromDatabase(): Promise<string[]> {
  const rows = await prisma.world.findMany({
    select: { name: true },
    orderBy: { name: "asc" },
  });
  return rows.map((row) => row.name);
}

const CHARACTER_SELECT = {
  id: true,
  name: true,
  streak: true,
  experience: true,
  level: true,
  vocation: true,
  world: true,
  formerWorlds: true,
  formerNames: true,
  verified: true,
  dailyExperience: { select: { id: true }, take: 2 },
} as const;

type CharacterRecord = Awaited<
  ReturnType<
    typeof prisma.character.findMany<{ select: typeof CHARACTER_SELECT }>
  >
>[number];

/**
 * Characters by name, ignoring case (`lower(name)`, backed by a unique index).
 * Keyed by the name as given, so a stored "foo bar" answers to "Foo Bar".
 */
function charactersByName(
  names: string[],
): Promise<Map<string, CharacterRecord>> {
  return loadByName(prisma, names, (ids) =>
    prisma.character.findMany({
      where: { id: { in: ids } },
      select: CHARACTER_SELECT,
    }),
  );
}

/**
 * Maps each highscore name to its stored character. A name we don't know may
 * be a rename, so it is looked up on TibiaData and matched by former names.
 * The map is keyed by the CURRENT highscore name, so later steps never look a
 * renamed character up by a name the database doesn't have yet.
 */
async function resolveCharacters(
  world: string,
  entries: HighscoreEntry[],
): Promise<{
  resolved: Map<string, CharacterRecord>;
  unknown: HighscoreEntry[];
}> {
  const names = entries.map((entry) => entry.name);
  const byName = await charactersByName(names);
  const resolved = new Map<string, CharacterRecord>();
  const claimed = new Set<string>();
  const missing: HighscoreEntry[] = [];

  for (const entry of entries) {
    const character = byName.get(entry.name);
    if (character) {
      resolved.set(entry.name, character);
      claimed.add(character.id);
    } else {
      missing.push(entry);
    }
  }

  if (missing.length === 0) return { resolved, unknown: [] };

  // The scheduler already caps concurrency, so fan out and let it queue.
  const details = await Promise.all(
    missing.map(async (entry) => {
      try {
        return { entry, details: await fetchCharacterDetails(entry.name) };
      } catch (error) {
        console.warn(
          `[${world}] Failed to check details for potential new char ${entry.name}`,
          error,
        );
        return { entry, details: null };
      }
    }),
  );

  const formerNames = [
    ...new Set(
      details.flatMap(
        ({ details }) => details?.character.character.former_names ?? [],
      ),
    ),
  ];
  const byFormerName = await charactersByName(formerNames);

  let deferred = 0;
  const unknown: HighscoreEntry[] = [];
  for (const { entry, details: detail } of details) {
    // Without the details there is no telling a rename from a new
    // character. Creating a row now would split the history in two, so try
    // again next run.
    if (!detail) {
      deferred++;
      continue;
    }
    const candidates = (detail.character.character.former_names ?? [])
      .map((name) => byFormerName.get(name))
      .filter(
        (c): c is CharacterRecord => c !== undefined && !claimed.has(c.id),
      );
    // An old name can be reused by another player, so prefer a match that
    // was already on this world.
    const match =
      candidates.find((c) => c.world === world) ?? candidates[0] ?? undefined;
    if (match) {
      console.log(
        `[${world}] Detected name change: ${match.name} -> ${entry.name}`,
      );
      resolved.set(entry.name, match);
      claimed.add(match.id);
    } else {
      unknown.push(entry);
    }
  }

  if (deferred > 0) {
    console.warn(
      `[${world}] ${deferred} new characters deferred: TibiaData details unavailable`,
    );
  }
  return { resolved, unknown };
}

type SnapshotRow = {
  id: string;
  characterId: string;
  dateKey: string;
  value: bigint;
  level: number;
  streak: number | null;
  observedAt: Date | null;
};

/**
 * The newest snapshots of each character, newest first. Reads through the
 * (characterId, date) index, so it costs a few rows per character no matter
 * how much history exists. Rows from before `dateKey` existed get their key
 * from the run date, the convention the original cron used.
 */
async function loadSnapshots(
  characterIds: string[],
  perCharacter: number,
): Promise<Map<string, StoredSnapshot[]>> {
  const result = new Map<string, StoredSnapshot[]>();
  for (const ids of chunk(characterIds, 1000)) {
    const rows = await prisma.$queryRaw<SnapshotRow[]>`
      SELECT de.id, de."characterId",
        COALESCE(de."dateKey", substring(de.date from 1 for 10)) AS "dateKey",
        de.value, de.level, de.streak, de."observedAt"
      FROM unnest(${ids}::text[]) AS c(id)
      CROSS JOIN LATERAL (
        SELECT * FROM "DailyExperience" d
        WHERE d."characterId" = c.id
        ORDER BY d.date DESC
        LIMIT ${perCharacter}
      ) de
    `;
    for (const row of rows) {
      const list = result.get(row.characterId) ?? [];
      list.push({
        id: row.id,
        dateKey: row.dateKey,
        value: BigInt(row.value),
        level: row.level,
        streak: row.streak,
        observedAt: row.observedAt,
      });
      result.set(row.characterId, list);
    }
  }
  for (const list of result.values()) {
    list.sort((left, right) => right.dateKey.localeCompare(left.dateKey));
  }
  return result;
}

/**
 * Streaks for prior rows written before streaks were stored per snapshot.
 * Recomputed from history once and saved on the row, so the next run reads
 * them directly.
 */
async function recoverLegacyStreaks(
  priors: Map<string, StoredSnapshot>,
): Promise<Map<string, number>> {
  const streaks = new Map<string, number>();
  if (priors.size === 0) return streaks;

  const history = await loadSnapshots([...priors.keys()], 400);
  for (const [characterId, prior] of priors) {
    const rows = (history.get(characterId) ?? []).filter(
      (row) => row.dateKey <= prior.dateKey,
    );
    streaks.set(
      characterId,
      streakFromHistory(
        rows.map((row) => ({
          value: row.value,
          dateKey: row.dateKey,
          date: "",
        })),
      ),
    );
  }

  const entries = [...priors.entries()];
  for (const batch of chunk(entries, 1000)) {
    const ids = batch.map(([, prior]) => prior.id);
    const values = batch.map(([characterId]) => streaks.get(characterId) ?? 0);
    await prisma.$executeRaw`
      UPDATE "DailyExperience" AS de SET streak = v.streak
      FROM unnest(${ids}::text[], ${values}::int[]) AS v(id, streak)
      WHERE de.id = v.id AND de.streak IS NULL
    `;
  }
  return streaks;
}

async function processWorld(
  world: string,
  stats: ProcessingStats,
): Promise<void> {
  const startTime = Date.now();
  try {
    console.log(`[${world}] Starting processing...`);

    // Fetch all pages in batches, then retry only the pages that failed so a
    // transient error does not turn the whole world into a partial result.
    const { items: allHighscores, pageOutcomes } =
      await fetchPagesWithRetry<HighscoreEntry>({
        pageCount: HIGHSCORE_PAGE_COUNT,
        pagesPerBatch: HIGHSCORE_PAGES_PER_BATCH,
        failedPageRetries: HIGHSCORE_FAILED_PAGE_RETRIES,
        fetchPage: (page) => fetchHighscorePage(page, world),
      });

    pageOutcomes.forEach((outcome, index) => {
      if (!outcome.ok) {
        const failure = outcome.failure ?? { kind: "network" as const };
        console.warn(
          `[${world}] Failed to fetch page ${index + 1} after retries`,
          failure,
        );
        recordPageFailure(stats, {
          world,
          page: index + 1,
          kind: failure.kind,
          ...(failure.status === undefined ? {} : { status: failure.status }),
        });
      }
    });

    const classification = classifyWorldFetch(pageOutcomes);
    stats.failedPagesCount += classification.failedPages;

    if (classification.status === "failed") {
      console.warn(`[${world}] All highscore pages failed to fetch`);
      stats.worldsFailed++;
      stats.failedWorlds.push(world);
      stats.errors.push({
        world,
        error: "All highscore pages failed to fetch",
      });
      return;
    }

    if (classification.status === "partial") {
      stats.partialWorlds.push(world);
      console.warn(
        `[${world}] Partial highscores data fetched (${classification.failedPages}/${classification.totalPages} failed)`,
      );
    }

    // Pages can be cached at different times; keep the freshest copy.
    const byName = new Map<string, HighscoreEntry>();
    for (const entry of allHighscores) {
      const seen = byName.get(entry.name);
      if (!seen || seen.observedAt < entry.observedAt) {
        byName.set(entry.name, entry);
      }
    }
    const uniqueHighscores = [...byName.values()];

    console.log(
      `[${world}] Fetched ${uniqueHighscores.length} unique characters`,
    );

    const { resolved, unknown } = await resolveCharacters(
      world,
      uniqueHighscores,
    );

    // Insert new characters in batches
    if (unknown.length > 0) {
      console.log(`[${world}] Creating ${unknown.length} new characters`);
      for (const batch of chunk(unknown, DATABASE_INSERT_BATCH_SIZE)) {
        await prisma.character.createMany({
          data: batch.map((entry) => ({
            name: entry.name,
            world,
            level: entry.level,
            experience: BigInt(entry.value),
            streak: 0,
            vocation: entry.vocation || null,
          })),
          skipDuplicates: true,
        });
      }
      stats.charactersCreated += unknown.length;

      const created = await charactersByName(
        unknown.map((entry) => entry.name),
      );
      for (const [name, character] of created) {
        resolved.set(name, character);
      }
    }

    if (rangeEnabled()) {
      stats.closingKeys.push(
        closingKey(allHighscores.map((h) => h.observedAt)),
      );
      if (resolved.size !== uniqueHighscores.length)
        stats.rangeWriteFailed = true;
    }
    const characterIds = [...new Set([...resolved.values()].map((c) => c.id))];
    // Looked up by id, so a world transfer still finds yesterday's row.
    const snapshots = await loadSnapshots(characterIds, 3);

    const observations = uniqueHighscores.flatMap((entry) => {
      const character = resolved.get(entry.name);
      if (!character) return [];
      const observation: HighscoreObservation = {
        characterId: character.id,
        value: BigInt(entry.value),
        level: entry.level,
        observedAt: entry.observedAt,
      };
      return [{ entry, character, observation }];
    });

    const legacyPriors = new Map<string, StoredSnapshot>();
    for (const { character, observation } of observations) {
      const prior = priorNeedingStreak(
        observation,
        snapshots.get(character.id) ?? [],
      );
      if (prior) legacyPriors.set(character.id, prior);
    }
    const recoveredStreaks = await recoverLegacyStreaks(legacyPriors);
    stats.legacyStreaksRecovered += recoveredStreaks.size;

    const creates: Array<SnapshotFields & { characterId: string }> = [];
    const updates: Array<Extract<SnapshotPlan, { kind: "update" }>> = [];
    const characterUpdates: {
      id: string;
      updates: {
        streak?: number;
        experience?: bigint;
        level?: number;
        world?: string;
        formerWorlds?: string[];
        name?: string;
        formerNames?: string[];
        vocation?: string;
      };
    }[] = [];
    const previousEligibleNames: string[] = [];
    const changedCharacterIds: string[] = [];
    const changedCharacterNames: string[] = [];

    for (const { entry, character, observation } of observations) {
      const plan = planSnapshot({
        observation,
        recent: snapshots.get(character.id) ?? [],
        world,
        priorStreak: recoveredStreaks.get(character.id),
      });

      if (plan.kind === "create") {
        creates.push({ ...plan.fields, characterId: character.id });
      } else if (plan.kind === "update") {
        updates.push(plan);
      } else if (plan.reason === "stale") {
        stats.staleObservationsSkipped++;
      }

      const updatesForCharacter: (typeof characterUpdates)[number]["updates"] =
        {};
      if (plan.kind !== "skip") {
        changedCharacterIds.push(character.id);
        // Both names: a rename leaves a cached page under the old one too.
        changedCharacterNames.push(character.name, entry.name);
        if (plan.characterStreak !== character.streak) {
          updatesForCharacter.streak = plan.characterStreak;
        }
        // Stale data must not roll the character back.
        if (
          observation.value !== character.experience ||
          observation.level !== character.level
        ) {
          updatesForCharacter.experience = observation.value;
          updatesForCharacter.level = observation.level;
        }
      }

      if (entry.vocation && character.vocation !== entry.vocation) {
        updatesForCharacter.vocation = entry.vocation;
      }

      if (character.world !== world) {
        console.log(
          `[${world}] Detected world change for ${character.name}: ${character.world} -> ${world}`,
        );
        updatesForCharacter.world = world;
        updatesForCharacter.formerWorlds = [
          ...(character.formerWorlds || []),
          character.world,
        ];
      }

      if (character.name !== entry.name) {
        if (character.verified && character.dailyExperience.length > 1) {
          previousEligibleNames.push(character.name);
        }
        updatesForCharacter.name = entry.name;
        updatesForCharacter.formerNames = [
          ...(character.formerNames || []),
          character.name,
        ];
      }

      if (Object.keys(updatesForCharacter).length > 0) {
        characterUpdates.push({
          id: character.id,
          updates: updatesForCharacter,
        });
      }
    }

    if (creates.length > 0) {
      console.log(
        `[${world}] Creating ${creates.length} daily experience records`,
      );
      for (const batch of chunk(creates, DATABASE_INSERT_BATCH_SIZE)) {
        const result = await prisma.dailyExperience.createMany({
          data: batch,
          skipDuplicates: true,
        });
        stats.dailyExperiencesCreated += result.count;
      }
    }

    if (updates.length > 0) {
      console.log(
        `[${world}] Updating ${updates.length} open-cycle daily experience records`,
      );
      for (const batch of chunk(updates, 100)) {
        const results = await Promise.allSettled(
          batch.map((plan) =>
            prisma.dailyExperience.updateMany({
              // Conditional, so an overlapping run with older data can't
              // overwrite a newer observation.
              where: {
                id: plan.id,
                OR: [
                  { observedAt: null },
                  { observedAt: { lt: plan.fields.observedAt } },
                ],
              },
              data: plan.fields,
            }),
          ),
        );
        for (const result of results) {
          if (result.status === "fulfilled") {
            stats.dailyExperiencesUpdated += result.value.count;
          }
        }
        const failed = results.filter((r) => r.status === "rejected").length;
        if (failed > 0) {
          stats.rangeWriteFailed = true;
          const firstError = results.find((r) => r.status === "rejected");
          console.warn(
            `[${world}] ${failed} snapshot updates failed`,
            firstError?.status === "rejected"
              ? String(firstError.reason).slice(0, 500)
              : "",
          );
        }
      }
    }

    // Batch update characters with controlled concurrency
    if (characterUpdates.length > 0) {
      console.log(`[${world}] Updating ${characterUpdates.length} characters`);

      for (const batch of chunk(characterUpdates, 100)) {
        const results = await Promise.allSettled(
          batch.map((u) =>
            prisma.character.update({
              where: { id: u.id },
              data: u.updates,
              select: { id: true },
            }),
          ),
        );

        const succeeded = results.filter(
          (r) => r.status === "fulfilled",
        ).length;
        const failed = results.filter((r) => r.status === "rejected").length;

        if (failed > 0) {
          stats.rangeWriteFailed = true;
          const firstError = results.find((r) => r.status === "rejected");
          console.warn(
            `[${world}] Batch update: ${succeeded} succeeded, ${failed} failed`,
            firstError?.status === "rejected"
              ? String(firstError.reason).slice(0, 500)
              : "",
          );
        }

        stats.charactersUpdated += succeeded;
      }
    }

    // The web caches profiles for a day; expire the ones this run changed.
    await revalidateWebCharacters(changedCharacterNames);

    if (changedCharacterIds.length > 0 || previousEligibleNames.length > 0) {
      const eligibleCharacters = await prisma.character.findMany({
        where: {
          id: { in: changedCharacterIds },
          verified: true,
        },
        select: {
          name: true,
          dailyExperience: { select: { id: true }, take: 2 },
        },
      });
      await notifyCanonicalCharacters([
        ...previousEligibleNames,
        ...eligibleCharacters
          .filter((character) => character.dailyExperience.length > 1)
          .map((character) => character.name),
      ]);
    }

    const executionTime = (Date.now() - startTime) / 1000;
    console.log(
      `[${world}] ✓ Completed in ${executionTime.toFixed(2)}s - ${
        unknown.length
      } new, ${characterUpdates.length} updated, ${creates.length} snapshots created, ${updates.length} refreshed`,
    );

    if (classification.status === "partial") {
      stats.worldsPartial++;
    } else {
      stats.worldsProcessed++;
    }
  } catch (error) {
    console.error(`[${world}] ✗ Failed:`, error);
    stats.worldsFailed++;
    stats.failedWorlds.push(world);
    stats.errors.push({
      world,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function seedPlayersExperience(): Promise<{
  success: boolean;
  message: string;
  executionTime: number;
  stats: ProcessingStats;
  worldsFallback: boolean;
  worldsSource: "env" | "tibiadata" | "database" | "none";
  worldsApiError?: RequestFailure;
  partialWorlds: string[];
  failedWorlds: string[];
  pageFailures: SeedPageFailure[];
  pageFailuresTruncated: boolean;
}> {
  console.log("Starting seedPlayersExperience job");
  const startTime = Date.now();

  const stats: ProcessingStats = {
    closingKeys: [],
    rangeWriteFailed: false,
    worldsProcessed: 0,
    worldsPartial: 0,
    worldsTotal: 0,
    worldsFailed: 0,
    failedPagesCount: 0,
    charactersCreated: 0,
    charactersUpdated: 0,
    dailyExperiencesCreated: 0,
    dailyExperiencesUpdated: 0,
    staleObservationsSkipped: 0,
    legacyStreaksRecovered: 0,
    brokenStreaksCleared: 0,
    errors: [],
    partialWorlds: [],
    failedWorlds: [],
    pageFailures: [],
    pageFailuresTruncated: false,
    startTime,
  };

  // SEED_WORLDS limits a run to a comma-separated list of worlds, for
  // re-running a failed world by hand or testing against a local database.
  const onlyWorlds = (process.env.SEED_WORLDS ?? "")
    .split(",")
    .map((world) => world.trim())
    .filter(Boolean);
  const resolvedWorlds = await resolveSeedWorlds({
    onlyWorlds,
    fetchWorldsFromApi: getAllWorlds,
    loadWorldsFromDatabase,
  });
  const worlds = resolvedWorlds.worlds;

  if (resolvedWorlds.fallbackUsed) {
    console.warn(
      `TibiaData /worlds failed, using ${worlds.length} worlds stored in the database`,
      resolvedWorlds.apiError ?? {},
    );
  } else if (resolvedWorlds.source === "none") {
    console.error(
      "Failed to fetch worlds from TibiaData and the database has none",
      resolvedWorlds.apiError ?? {},
    );
  }

  const seedMeta = {
    worldsFallback: resolvedWorlds.fallbackUsed,
    worldsSource: resolvedWorlds.source,
    ...(resolvedWorlds.apiError
      ? { worldsApiError: resolvedWorlds.apiError }
      : {}),
    partialWorlds: stats.partialWorlds,
    failedWorlds: stats.failedWorlds,
    pageFailures: stats.pageFailures,
    pageFailuresTruncated: stats.pageFailuresTruncated,
  };

  if (worlds.length === 0) {
    return {
      success: false,
      message: "Failed to fetch worlds",
      executionTime: (Date.now() - startTime) / 1000,
      stats,
      ...seedMeta,
    };
  }

  stats.worldsTotal = worlds.length;
  console.log(`Processing ${worlds.length} worlds...`);

  const worldChunks = chunk(worlds, WORLD_PROCESSING_CONCURRENCY);

  for (const worldBatch of worldChunks) {
    await Promise.all(worldBatch.map((world) => processWorld(world, stats)));
  }

  try {
    stats.brokenStreaksCleared = await clearBrokenStreaks(new Date());
  } catch (error) {
    console.error("Failed to clear broken streaks", error);
  }

  const now = new Date();
  if (
    rangeEnabled() &&
    completeClosingSeed(resolvedWorlds.source, worlds, stats, now)
  ) {
    try {
      const result = await computeWeeklyRange(worlds, now);
      console.log("Weekly comparison", result);
    } catch (error) {
      // The weekly transaction rolls back independently. Keep the existing
      // rankings, achievements and pet jobs running after a successful seed.
      console.error("Weekly comparison failed", error);
    }
  }

  const executionTime = (Date.now() - startTime) / 1000;

  const summary = `Processed ${stats.worldsProcessed}/${stats.worldsTotal} worlds (Partial: ${stats.worldsPartial}, Failed: ${stats.worldsFailed}, Failed pages: ${stats.failedPagesCount}) in ${executionTime.toFixed(2)}s - Created: ${stats.charactersCreated} chars, Updated: ${stats.charactersUpdated} chars, Snapshots: ${stats.dailyExperiencesCreated} created, ${stats.dailyExperiencesUpdated} refreshed, ${stats.staleObservationsSkipped} stale skipped, ${stats.legacyStreaksRecovered} legacy streaks recovered, ${stats.brokenStreaksCleared} broken streaks cleared`;

  console.log(summary);

  if (stats.worldsFailed > 0) {
    console.warn(`${stats.worldsFailed} worlds failed. Errors:`, stats.errors);
  }

  return {
    success: stats.worldsFailed === 0,
    message: summary,
    executionTime,
    stats,
    ...seedMeta,
    partialWorlds: stats.partialWorlds,
    failedWorlds: stats.failedWorlds,
    pageFailures: stats.pageFailures,
    pageFailuresTruncated: stats.pageFailuresTruncated,
  };
}

// Run standalone
if (require.main === module) {
  seedPlayersExperience()
    .then((result) => {
      console.log("Job completed:", result);
      process.exit(result.success ? 0 : 1);
    })
    .catch((error) => {
      console.error("Job failed:", error);
      process.exit(1);
    })
    .finally(() => {
      prisma.$disconnect();
    });
}
