import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { indexableCutoff, MIN_INDEXABLE_TRACKED_DAYS } from "@/lib/indexing";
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
  updatedAt: Date;
}

function fixturesEnabled(): boolean {
  return process.env.SEO_CONTRACT_FIXTURES === "1";
}

/**
 * Keyset pagination over Character only. One scan of the Character table
 * (~150k rows) finds the first id of every sitemap partition (every
 * PAGE_SIZE-th eligible id, ordered by id); a partition is then the id range
 * [start, nextStart), served by the primary key with no OFFSET. Eligibility is
 * the shared definition in lib/indexing and reads only Character columns:
 * aggregating DailyExperience here timed out in production.
 */
async function queryPartitionStartIds(): Promise<string[]> {
  const cutoff = indexableCutoff();
  const rows = await prisma.$queryRaw<BoundaryRow[]>`
    SELECT id FROM (
      SELECT
        c.id,
        ROW_NUMBER() OVER (ORDER BY c.id) AS rn
      FROM "Character" AS c
      WHERE c."trackedDays" >= ${MIN_INDEXABLE_TRACKED_DAYS}::int
        AND c."updatedAt" >= ${cutoff}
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
  const cutoff = indexableCutoff();
  const rows = await prisma.$queryRaw<RawCharacterRow[]>`
    SELECT c.name, c."updatedAt"
    FROM "Character" AS c
    WHERE c.id >= ${startId}
      AND (${endId}::text IS NULL OR c.id < ${endId})
      AND c."trackedDays" >= ${MIN_INDEXABLE_TRACKED_DAYS}::int
      AND c."updatedAt" >= ${cutoff}
    ORDER BY c.id
  `;
  return rows.map((row) => ({
    name: row.name,
    lastModified: new Date(row.updatedAt).toISOString(),
  }));
}

const getCachedPartitionStartIds = unstable_cache(
  queryPartitionStartIds,
  ["eligible-character-sitemap-partitions-v3"],
  { revalidate: 3600 },
);

const getCachedCharactersInRange = unstable_cache(
  queryCharactersInRange,
  ["eligible-character-sitemap-range-v3"],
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
