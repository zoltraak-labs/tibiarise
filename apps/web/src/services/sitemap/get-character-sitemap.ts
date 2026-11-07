import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import {
  indexableCutoffDateKey,
  MIN_INDEXABLE_SNAPSHOTS,
} from "@/lib/indexing";
import { CHARACTER_SITEMAP_PAGE_SIZE } from "@/lib/sitemap";

interface BoundaryRow {
  id: string;
}

interface CharacterRow {
  name: string;
  /** ISO string: unstable_cache JSON-serializes, so a Date would not survive. */
  lastModified: string;
}

interface RawCharacterRow {
  name: string;
  lastModified: Date;
}

function fixturesEnabled(): boolean {
  return process.env.SEO_CONTRACT_FIXTURES === "1";
}

/**
 * Keyset pagination. One scan finds the first character id of every sitemap
 * partition (every PAGE_SIZE-th eligible id, ordered by id). A partition is
 * then the id range [start, nextStart), served by the DailyExperience
 * (characterId, ...) index with no OFFSET. Eligibility is the shared
 * definition in lib/indexing.
 *
 * The recency window lives in WHERE, not HAVING: the table keeps a year of
 * rows for every character, and aggregating all of it hourly would spill into
 * big parallel hash aggregates (prod's 64MB /dev/shm fails on those). Filtering
 * first lets the (dateKey, ...) index cut it to the last ~90 days.
 */
async function queryPartitionStartIds(): Promise<string[]> {
  const cutoff = indexableCutoffDateKey();
  const rows = await prisma.$queryRaw<BoundaryRow[]>`
    SELECT id FROM (
      SELECT
        e."characterId" AS id,
        ROW_NUMBER() OVER (ORDER BY e."characterId") AS rn
      FROM "DailyExperience" AS e
      WHERE e."dateKey" >= ${cutoff}::text
      GROUP BY e."characterId"
      HAVING COUNT(*) >= ${MIN_INDEXABLE_SNAPSHOTS}::int
    ) AS eligible
    WHERE (rn - 1) % ${CHARACTER_SITEMAP_PAGE_SIZE}::int = 0
    ORDER BY id
  `;
  return rows.map((row) => row.id);
}

async function queryCharactersInRange(
  startId: string,
  endId: string | null,
): Promise<CharacterRow[]> {
  const cutoff = indexableCutoffDateKey();
  const rows = await prisma.$queryRaw<RawCharacterRow[]>`
    SELECT
      c.name,
      GREATEST(c."updatedAt", eligible.last_modified) AS "lastModified"
    FROM (
      SELECT
        e."characterId" AS id,
        MAX(e."updatedAt") AS last_modified
      FROM "DailyExperience" AS e
      WHERE e."characterId" >= ${startId}
        AND (${endId}::text IS NULL OR e."characterId" < ${endId})
        AND e."dateKey" >= ${cutoff}::text
      GROUP BY e."characterId"
      HAVING COUNT(*) >= ${MIN_INDEXABLE_SNAPSHOTS}::int
    ) AS eligible
    INNER JOIN "Character" AS c ON c.id = eligible.id
    ORDER BY c.id
  `;
  return rows.map((row) => ({
    name: row.name,
    lastModified: new Date(row.lastModified).toISOString(),
  }));
}

const getCachedPartitionStartIds = unstable_cache(
  queryPartitionStartIds,
  ["eligible-character-sitemap-partitions-v2"],
  { revalidate: 3600 },
);

const getCachedCharactersInRange = unstable_cache(
  queryCharactersInRange,
  ["eligible-character-sitemap-range-v2"],
  { revalidate: 3600 },
);

/** Number of character sitemap partitions (each holds PAGE_SIZE characters). */
export async function getCharacterPartitionCount(): Promise<number> {
  if (fixturesEnabled()) return 1;
  return (await getCachedPartitionStartIds()).length;
}

export async function getEligibleCharacters(
  page: number,
): Promise<CharacterRow[]> {
  if (fixturesEnabled()) {
    return page === 0
      ? [
          {
            name: "SEO Contract Knight",
            lastModified: "2026-01-03T00:00:00.000Z",
          },
        ]
      : [];
  }

  const starts = await getCachedPartitionStartIds();
  const startId = starts[page];
  if (startId === undefined) return [];
  return getCachedCharactersInRange(startId, starts[page + 1] ?? null);
}
