import type { prisma } from "@/lib/db";

type NameDb = Pick<typeof prisma, "$queryRaw">;

/**
 * Id of the character with this name, ignoring case. Uses the unique
 * `lower("name")` index (`lower(name) = lower($1)`), which Prisma's
 * `mode: "insensitive"` (ILIKE) cannot, so it is an index lookup instead of a
 * scan. The index allows one row per name, so there is at most one match.
 */
export async function findCharacterIdByName(
  db: NameDb,
  name: string,
): Promise<string | null> {
  const [row] = await db.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Character" WHERE lower("name") = lower(${name}) LIMIT 1`;
  return row?.id ?? null;
}
