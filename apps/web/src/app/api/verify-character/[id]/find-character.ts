import type { prisma } from "@/lib/db";

const withHistoryCount = {
  _count: { select: { dailyExperience: true } },
} as const;

type Db = Pick<typeof prisma, "character">;

/**
 * Finds the row a verification should claim. The exact-name lookups hit the
 * unique index; the case-insensitive scan is only a fallback for rows whose
 * spelling drifted. Among former-name matches the current world wins, since
 * old names are reusable.
 */
export async function findCharacterForVerification(
  db: Db,
  {
    name,
    world,
    formerNames,
  }: { name: string; world: string; formerNames: string[] },
) {
  const byName =
    (await db.character.findUnique({
      where: { name },
      include: withHistoryCount,
    })) ??
    (await db.character.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
      include: withHistoryCount,
    }));
  if (byName || formerNames.length === 0) return byName;

  let byFormerName = await db.character.findMany({
    where: { name: { in: formerNames } },
    include: withHistoryCount,
  });
  if (byFormerName.length === 0) {
    byFormerName = await db.character.findMany({
      where: {
        OR: formerNames.map((former) => ({
          name: { equals: former, mode: "insensitive" as const },
        })),
      },
      include: withHistoryCount,
    });
  }
  return (
    byFormerName.find((row) => row.world === world) ?? byFormerName[0] ?? null
  );
}
