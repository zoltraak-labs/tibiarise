import "dotenv/config";
import type { Pool, PoolClient } from "pg";
import { Pool as PgPool } from "pg";
import { mergeWeeklyRange } from "./lib/merge-weekly-range";
import type { JobResult } from "./lib/runner";

/**
 * Joins Character rows whose names differ only by case ("Foo Bar" and
 * "foo bar"). The highscore cron matched names exactly, so a name whose casing
 * drifted got a second row and the experience history was split in two.
 *
 *   npm run merge-duplicates --workspace=@tibiarise/cron              dry run
 *   npm run merge-duplicates --workspace=@tibiarise/cron -- --apply   merge
 *   ... -- --only="foo bar,other name"                                limit to names
 *
 * Nothing is written without `--apply`; the dry run only reads.
 *
 * Survivor (see `chooseSurvivor`): the row with an owner, then a verified
 * one, then the one with the most DailyExperience rows, then the higher
 * experience, then the oldest, then the lowest id. The survivor keeps its id
 * and its name; the next highscore run corrects the casing like any rename.
 *
 * Each group is one transaction, with its Character rows locked. Every
 * relation to Character moves to the survivor. Where both rows hold a value
 * under a unique key, one is kept and the other deleted:
 *   - DailyExperience (cycle): the newer observation, the survivor on a tie.
 *   - CharacterImage (kind): the survivor's, else the most recently updated.
 *   - CharacterAchievement (badge): the higher bestValue.
 *   - ProfitEntry (sessionKey), CharacterEvent (occurredAt, type), PartyMember
 *     (party): the survivor's.
 * The absorbed row is then deleted. The foreign keys without ON DELETE
 * CASCADE make that fail, and the group roll back, if a relation was missed.
 *
 * A group whose rows belong to two different users is skipped and reported:
 * which owner wins is a decision for a person.
 *
 * Streaks and xpGained on the joined history are not recomputed; run
 * `backfill` for the survivors if they matter.
 */

export type CandidateRow = {
  id: string;
  name: string;
  userId: string | null;
  verified: boolean | null;
  /** DailyExperience rows the character has. */
  history: number;
  experience: bigint;
  createdAt: Date;
};

/** The row that keeps its id. The rule is documented above. */
export function chooseSurvivor<T extends CandidateRow>(rows: T[]): T {
  if (rows.length === 0) throw new Error("A duplicate group needs rows");
  return [...rows].sort((left, right) => {
    const owned = Number(right.userId !== null) - Number(left.userId !== null);
    if (owned !== 0) return owned;
    const verified =
      Number(right.verified === true) - Number(left.verified === true);
    if (verified !== 0) return verified;
    if (right.history !== left.history) return right.history - left.history;
    if (right.experience !== left.experience) {
      return right.experience > left.experience ? 1 : -1;
    }
    const age = left.createdAt.getTime() - right.createdAt.getTime();
    if (age !== 0) return age;
    return left.id < right.id ? -1 : 1;
  })[0];
}

/** Distinct owners of a group, when there is more than one. */
export function ownerConflict(rows: CandidateRow[]): string[] | null {
  const owners = [
    ...new Set(rows.map((row) => row.userId).filter((id) => id !== null)),
  ];
  return owners.length > 1 ? (owners as string[]) : null;
}

type RawRow = {
  id: string;
  name: string;
  key: string;
  userId: string | null;
  verified: boolean | null;
  history: string;
  experience: string;
  createdAt: Date;
};

function toCandidate(row: RawRow): CandidateRow & { key: string } {
  return {
    id: row.id,
    name: row.name,
    key: row.key,
    userId: row.userId,
    verified: row.verified,
    history: Number(row.history),
    experience: BigInt(row.experience),
    createdAt: row.createdAt,
  };
}

const CANDIDATE_COLUMNS = `
  c.id, c.name, lower(c.name) AS key, c."userId", c.verified, c."createdAt",
  c.experience::text AS experience,
  (SELECT count(*) FROM "DailyExperience" d WHERE d."characterId" = c.id)::text AS history`;

/** Tables that point at a Character, what moves and how conflicts resolve. */
const MOVED_TABLES = [
  "DailyExperience",
  "DailyCharacterLevel",
  "CharacterImage",
  "CharacterAchievement",
  "ProfitEntry",
  "CharacterEvent",
  "PartyMember",
  "OverlayConfig",
  "PetFeed",
] as const;
type MovedTable = (typeof MOVED_TABLES)[number];

export type Group = {
  key: string;
  survivor: CandidateRow;
  absorbed: CandidateRow[];
  /** Rows per table that move off the absorbed characters (before conflicts). */
  absorbedRows: Record<MovedTable, number>;
  conflictingOwners: string[] | null;
};

export type MergeSummary = {
  success: boolean;
  apply: boolean;
  groups: number;
  absorbedCharacters: number;
  skippedOwnerConflicts: number;
  merged: number;
  failed: number;
  remainingDuplicateNames: number;
  details: Group[];
  droppedStorageKeys: string[];
};

type Log = (message: string) => void;

async function findKeys(
  client: PoolClient,
  only: string[] | undefined,
): Promise<string[]> {
  const { rows } = await client.query<{ key: string }>(
    `SELECT lower(name) AS key FROM "Character"
     WHERE ($1::text[] IS NULL OR lower(name) = ANY($1))
     GROUP BY lower(name) HAVING count(*) > 1
     ORDER BY lower(name)`,
    [only ? only.map((name) => name.toLowerCase()) : null],
  );
  return rows.map((row) => row.key);
}

async function loadGroup(
  client: PoolClient,
  key: string,
  lock: boolean,
): Promise<Group | null> {
  const { rows } = await client.query<RawRow>(
    `SELECT ${CANDIDATE_COLUMNS} FROM "Character" c
     WHERE lower(c.name) = $1 ORDER BY c.id ${lock ? "FOR UPDATE OF c" : ""}`,
    [key],
  );
  if (rows.length < 2) return null;
  const candidates = rows.map(toCandidate);
  const survivor = chooseSurvivor(candidates);
  const absorbed = candidates.filter((row) => row.id !== survivor.id);
  const absorbedIds = absorbed.map((row) => row.id);

  const absorbedRows = {} as Record<MovedTable, number>;
  for (const table of MOVED_TABLES) {
    const { rows: counts } = await client.query<{ count: string }>(
      `SELECT count(*) FROM "${table}" WHERE "characterId" = ANY($1)`,
      [absorbedIds],
    );
    absorbedRows[table] = Number(counts[0].count);
  }
  return {
    key,
    survivor,
    absorbed,
    absorbedRows,
    conflictingOwners: ownerConflict(candidates),
  };
}

/**
 * Deletes, among the rows of the group, those that lose a unique-key conflict
 * with a row of ANOTHER character in the group. `cycle` is the SQL expression
 * of the unique key, `rank` orders the winner first. `ties` is appended so
 * the choice is deterministic.
 */
async function resolveConflicts(
  client: PoolClient,
  table: MovedTable,
  groupIds: string[],
  survivorId: string,
  {
    key,
    rank,
    survivorFirst = false,
    returning,
  }: {
    key: string;
    rank: string;
    /** The survivor's row wins outright; otherwise it only wins ties. */
    survivorFirst?: boolean;
    returning?: string;
  },
): Promise<Record<string, unknown>[]> {
  const { rows } = await client.query(
    `DELETE FROM "${table}" WHERE id IN (
       SELECT id FROM (
         SELECT t.id,
           row_number() OVER (
             PARTITION BY ${key}
             ORDER BY ${
               survivorFirst
                 ? `("characterId" = $2) DESC, ${rank}`
                 : `${rank}, ("characterId" = $2) DESC`
}, t.id
           ) AS rn,
           min("characterId") OVER (PARTITION BY ${key})
             <> max("characterId") OVER (PARTITION BY ${key}) AS crosses
         FROM "${table}" t
         WHERE "characterId" = ANY($1)
       ) ranked
       WHERE crosses AND rn > 1
     ) ${returning ? `RETURNING ${returning}` : ""}`,
    [groupIds, survivorId],
  );
  return rows;
}

async function mergeGroup(
  client: PoolClient,
  key: string,
  droppedStorageKeys: string[],
): Promise<Group | null> {
  await client.query("BEGIN");
  try {
    const group = await loadGroup(client, key, true);
    if (!group || group.conflictingOwners) {
      await client.query("ROLLBACK");
      return group;
    }
    const survivorId = group.survivor.id;
    const absorbedIds = group.absorbed.map((row) => row.id);
    const groupIds = [survivorId, ...absorbedIds];

    // Newer observation wins; the survivor on a tie. Legacy rows without a
    // dateKey belong to the cycle of their run date.
    await resolveConflicts(client, "DailyExperience", groupIds, survivorId, {
      key: `COALESCE(t."dateKey", substring(t.date from 1 for 10))`,
      rank: `COALESCE(t."observedAt", t.date::timestamptz) DESC`,
    });
    await resolveConflicts(
      client,
      "DailyCharacterLevel",
      groupIds,
      survivorId,
      {
        key: `t."dateKey"`,
        rank: `t."observedAt" DESC`,
      },
    );
    // The survivor's picture is the one the owner chose; else the newest.
    const droppedImages = await resolveConflicts(
      client,
      "CharacterImage",
      groupIds,
      survivorId,
      {
        key: `t.kind`,
        rank: `t."updatedAt" DESC`,
        survivorFirst: true,
        returning: `"storageKey"`,
      },
    );
    for (const image of droppedImages) {
      if (typeof image.storageKey === "string") {
        droppedStorageKeys.push(image.storageKey);
      }
    }
    await resolveConflicts(
      client,
      "CharacterAchievement",
      groupIds,
      survivorId,
      {
        key: `t."badgeId"`,
        rank: `t."bestValue" DESC, t."unlockedAt" ASC NULLS LAST`,
      },
    );
    // Same hunt copied twice: keep the survivor's. Entries without a
    // sessionKey (made on the site) never conflict.
    await client.query(
      `DELETE FROM "ProfitEntry" WHERE id IN (
         SELECT id FROM (
           SELECT t.id,
             row_number() OVER (
               PARTITION BY t."sessionKey"
               ORDER BY ("characterId" = $2) DESC, t.id
             ) AS rn,
             min("characterId") OVER (PARTITION BY t."sessionKey")
               <> max("characterId") OVER (PARTITION BY t."sessionKey") AS crosses
           FROM "ProfitEntry" t
           WHERE "characterId" = ANY($1) AND t."sessionKey" IS NOT NULL
         ) ranked WHERE crosses AND rn > 1
       )`,
      [groupIds, survivorId],
    );
    await resolveConflicts(client, "CharacterEvent", groupIds, survivorId, {
      key: `t."occurredAt", t.type`,
      rank: `t."receivedAt" DESC`,
      survivorFirst: true,
    });
    // Both rows in one party: keep one membership, and the leader flag if
    // either held it.
    await client.query(
      `UPDATE "PartyMember" SET "isLeader" = true
       WHERE "characterId" = $2 AND "partyId" IN (
         SELECT "partyId" FROM "PartyMember"
         WHERE "characterId" = ANY($1) AND "isLeader"
       )`,
      [absorbedIds, survivorId],
    );
    await resolveConflicts(client, "PartyMember", groupIds, survivorId, {
      key: `t."partyId"`,
      rank: `t."isLeader" DESC`,
      survivorFirst: true,
    });

    for (const statement of mergeWeeklyRange(survivorId, absorbedIds)) {
      await client.query(statement.text, statement.values);
    }

    for (const table of MOVED_TABLES) {
      await client.query(
        `UPDATE "${table}" SET "characterId" = $2 WHERE "characterId" = ANY($1)`,
        [absorbedIds, survivorId],
      );
    }

    // The survivor takes the best of the cached counters and what the
    // absorbed rows know about ownership and names.
    await client.query(
      `UPDATE "Character" s SET
         "levelVisitAttemptAt" = x."levelVisitAttemptAt",
         "levelCronAttemptAt" = x."levelCronAttemptAt",
         level = x.level,
         experience = x.experience,
         "activeDays" = x."activeDays",
         "bestStreak" = x."bestStreak",
         "trackedDays" = x."trackedDays",
         "formerNames" = x."formerNames",
         "previousOwnerId" = COALESCE(s."previousOwnerId", x."previousOwnerId"),
         "lapsedOwnerId" = COALESCE(s."lapsedOwnerId", x."lapsedOwnerId")
       FROM (
         SELECT
           (array_agg(level ORDER BY experience DESC))[1] AS level,
           max("levelVisitAttemptAt") AS "levelVisitAttemptAt",
           max("levelCronAttemptAt") AS "levelCronAttemptAt",
           max(experience) AS experience,
           max("activeDays") AS "activeDays",
           max("bestStreak") AS "bestStreak",
           max("trackedDays") AS "trackedDays",
           (array_agg("previousOwnerId") FILTER (WHERE "previousOwnerId" IS NOT NULL))[1] AS "previousOwnerId",
           (array_agg("lapsedOwnerId") FILTER (WHERE "lapsedOwnerId" IS NOT NULL))[1] AS "lapsedOwnerId",
           COALESCE((
             SELECT array_agg(DISTINCT n) FROM "Character" c2,
               unnest(c2."formerNames") AS n
             WHERE c2.id = ANY($1) AND lower(n) <> $3
           ), '{}') AS "formerNames"
         FROM "Character" WHERE id = ANY($1)
       ) x
       WHERE s.id = $2`,
      [groupIds, survivorId, key],
    );

    await client.query(`DELETE FROM "Character" WHERE id = ANY($1)`, [
      absorbedIds,
    ]);
    await client.query("COMMIT");
    return group;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

export async function mergeDuplicateCharacters(options: {
  pool: Pool;
  apply?: boolean;
  /** Names (any casing) to limit the merge to. */
  only?: string[];
  log?: Log;
}): Promise<MergeSummary> {
  const { pool, apply = false, only, log = console.log } = options;
  const client = await pool.connect();
  const summary: MergeSummary = {
    success: true,
    apply,
    groups: 0,
    absorbedCharacters: 0,
    skippedOwnerConflicts: 0,
    merged: 0,
    failed: 0,
    remainingDuplicateNames: 0,
    details: [],
    droppedStorageKeys: [],
  };
  try {
    const keys = await findKeys(client, only);
    summary.groups = keys.length;
    log(
      `${apply ? "APPLY" : "DRY RUN"}: ${keys.length} character names exist in more than one casing`,
    );

    for (const key of keys) {
      try {
        const group = apply
          ? await mergeGroup(client, key, summary.droppedStorageKeys)
          : await loadGroup(client, key, false);
        if (!group) continue;
        summary.details.push(group);
        summary.absorbedCharacters += group.absorbed.length;
        const absorbedNames = group.absorbed.map((row) => `"${row.name}"`);
        if (group.conflictingOwners) {
          summary.skippedOwnerConflicts++;
          log(
            `SKIP "${group.survivor.name}": owned by different users (${group.conflictingOwners.join(", ")}), needs a manual decision`,
          );
          continue;
        }
        if (apply) summary.merged++;
        log(
          `${apply ? "MERGED" : "WOULD MERGE"} ${absorbedNames.join(", ")} into "${group.survivor.name}" (${group.survivor.id}); moves ${JSON.stringify(group.absorbedRows)}`,
        );
      } catch (error) {
        summary.failed++;
        log(`FAILED "${key}": ${(error as Error).message}`);
      }
    }

    if (apply) {
      summary.remainingDuplicateNames = (await findKeys(client, only)).length;
    } else {
      summary.remainingDuplicateNames = keys.length;
    }
    summary.success =
      summary.failed === 0 &&
      (!apply ||
        summary.remainingDuplicateNames === summary.skippedOwnerConflicts);
    if (!apply && keys.length > 0) {
      log("Nothing was written. Re-run with --apply to merge.");
    }
    if (summary.droppedStorageKeys.length > 0) {
      log(
        `Photos dropped on a conflict (delete these from storage): ${summary.droppedStorageKeys.join(", ")}`,
      );
    }
    return summary;
  } finally {
    client.release();
  }
}

/** The `merge-duplicates` cron command. Dry run unless `--apply` is passed. */
export async function runMergeDuplicates(
  args = process.argv.slice(2),
): Promise<JobResult> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required");
  const onlyFlag = args.find((arg) => arg.startsWith("--only="));
  const only = onlyFlag
    ?.slice("--only=".length)
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

  const pool = new PgPool({ connectionString, max: 2 });
  try {
    const { details, ...summary } = await mergeDuplicateCharacters({
      pool,
      apply: args.includes("--apply"),
      only,
    });
    return { ...summary, groupsDetail: details.length };
  } finally {
    await pool.end();
  }
}
