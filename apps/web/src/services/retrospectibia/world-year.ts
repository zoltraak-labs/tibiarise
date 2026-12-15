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
 * XP of the year for every character now in a world, measured exactly like
 * the story measures its own: rows from before July 2026 have no `dateKey`
 * and take the day of `date`, and XP earned on an earlier world counts.
 */
export async function queryWorldYear(
  db: Pick<typeof prisma, "$queryRaw">,
  world: string,
  now: Date = new Date(),
): Promise<WorldYearRow[]> {
  const first = addDays(RETROSPECTIBIA_FROM, 1);
  const last = addDays(RETROSPECTIBIA_TO, 1);
  const closed = closedSnapshotDateKey(now);
  return db.$queryRaw<WorldYearRow[]>`
    SELECT c."id", c."vocation", SUM(d."xpGained")::float8 AS "gained"
    FROM "Character" c
    JOIN "DailyExperience" d ON d."characterId" = c."id"
    WHERE c."world" = ${world}
      AND COALESCE(d."dateKey", substring(d."date" from 1 for 10))
        BETWEEN ${first} AND ${closed < last ? closed : last}
    GROUP BY c."id", c."vocation"
    HAVING SUM(d."xpGained") > 0`;
}

/** Runs once per world every six hours, not on every story. */
export const loadWorldYear = unstable_cache(
  (world: string) => queryWorldYear(prisma, world),
  // The number changes with the query, so old totals are not read back.
  ["retrospectibia-world-year", "2"],
  { revalidate: 6 * 60 * 60 },
);

/**
 * Places the character among everyone else in the world. Its own total comes
 * from the same rows as the others, so two characters can never both be ahead
 * of each other. `gained` stands in only when the rows do not have it yet.
 */
export function rankInWorld(
  rows: WorldYearRow[],
  own: { ids: string[]; vocation: string | null; gained: number },
): RankInput {
  const others = rows.filter((row) => !own.ids.includes(row.id));
  const ownRows = rows.filter((row) => own.ids.includes(row.id));
  const gained = ownRows.length
    ? ownRows.reduce((sum, row) => sum + row.gained, 0)
    : own.gained;
  const place = (group: WorldYearRow[]) => ({
    place: 1 + group.filter((row) => row.gained > gained).length,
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
