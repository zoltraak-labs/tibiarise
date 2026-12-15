import {
  addDays,
  closedSnapshotDateKey,
  vocationFamilyOf,
} from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import {
  type RankInput,
  RETROSPECTIBIA_FROM,
  RETROSPECTIBIA_TO,
} from "@/domains/retrospectibia";
import { prisma } from "@/lib/db";

/** XP one tracked character gained in the year, in one world. */
export interface WorldYearRow {
  id: string;
  vocation: string | null;
  gained: number;
}

/**
 * Sums a year of snapshots for a whole world, so it runs once per world every
 * six hours and not on every story. Reads by the (world, dateKey) index.
 */
export const loadWorldYear = unstable_cache(
  async (world: string): Promise<WorldYearRow[]> => {
    const last = addDays(RETROSPECTIBIA_TO, 1);
    const closed = closedSnapshotDateKey();
    return prisma.$queryRaw<WorldYearRow[]>`
      SELECT d."characterId" AS "id", c."vocation",
        SUM(d."xpGained")::float8 AS "gained"
      FROM "DailyExperience" d
      JOIN "Character" c ON c."id" = d."characterId"
      WHERE d."world" = ${world}
        AND d."dateKey" >= ${addDays(RETROSPECTIBIA_FROM, 1)}
        AND d."dateKey" <= ${closed < last ? closed : last}
      GROUP BY d."characterId", c."vocation"
      HAVING SUM(d."xpGained") > 0`;
  },
  ["retrospectibia-world-year"],
  { revalidate: 6 * 60 * 60 },
);

/** Places the story's own total among everyone else in the world. */
export function rankInWorld(
  rows: WorldYearRow[],
  own: { ids: string[]; vocation: string | null; gained: number },
): RankInput {
  const others = rows.filter((row) => !own.ids.includes(row.id));
  const place = (group: WorldYearRow[]) => ({
    place: 1 + group.filter((row) => row.gained > own.gained).length,
    total: 1 + group.length,
  });
  const family = vocationFamilyOf(own.vocation);
  return {
    world: place(others),
    vocation: family
      ? {
          family,
          ...place(
            others.filter((row) => vocationFamilyOf(row.vocation) === family),
          ),
        }
      : null,
  };
}
