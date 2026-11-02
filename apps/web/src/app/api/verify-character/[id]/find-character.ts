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
  const pick = <T extends { world: string }>(rows: T[]): T | null =>
    rows.find((row) => row.world === world) ?? rows[0] ?? null;

  // Every exact lookup hits the unique index, so all of them run before
  // any case-insensitive scan.
  const exactName = await db.character.findUnique({
    where: { name },
    include: withHistoryCount,
  });
  if (exactName) return exactName;

  if (formerNames.length > 0) {
    const exactFormer = await db.character.findMany({
      where: { name: { in: formerNames } },
      include: withHistoryCount,
    });
    if (exactFormer.length > 0) return pick(exactFormer);
  }

  const insensitiveName = await db.character.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    include: withHistoryCount,
  });
  if (insensitiveName || formerNames.length === 0) return insensitiveName;

  return pick(
    await db.character.findMany({
      where: {
        OR: formerNames.map((former) => ({
          name: { equals: former, mode: "insensitive" as const },
        })),
      },
      include: withHistoryCount,
    }),
  );
}
