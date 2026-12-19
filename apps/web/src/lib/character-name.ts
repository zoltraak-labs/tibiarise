import type { prisma } from "@/lib/db";

type NameDb = Pick<typeof prisma, "$queryRaw">;
type FormerNameDb = Pick<typeof prisma, "$queryRaw" | "character">;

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

/**
 * Id of the character that used this name, ignoring case. The GIN index on
 * `formerNames` hits the exact spelling; any other casing needs the scan
 * (`unnest` + `lower`), the same fallback Retrospectibia already uses.
 */
export async function findCharacterIdByFormerName(
  db: FormerNameDb,
  name: string,
): Promise<string | null> {
  const exact = await db.character.findFirst({
    where: { formerNames: { has: name } },
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });
  if (exact) return exact.id;
  const [row] = await db.$queryRaw<{ id: string }[]>`
    SELECT c."id" FROM "Character" c
    WHERE EXISTS (
      SELECT 1 FROM unnest(c."formerNames") f WHERE lower(f) = lower(${name})
    )
    ORDER BY c."updatedAt" DESC
    LIMIT 1`;
  return row?.id ?? null;
}
