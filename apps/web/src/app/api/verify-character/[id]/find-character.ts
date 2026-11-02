import type { prisma } from "@/lib/db";

const withHistoryCount = {
  _count: { select: { dailyExperience: true } },
} as const;

type Db = Pick<typeof prisma, "character" | "$queryRaw">;

/**
 * Finds the row a verification should claim. The exact-name lookups hit the
 * unique index; the case-insensitive scan is only a fallback for rows whose
 * spelling drifted, and it uses the `lower("name")` expression index. Among
 * former-name matches the current world wins, since old names are reusable.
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

  const timed = async <T>(step: string, run: () => Promise<T>): Promise<T> => {
    const startedAt = Date.now();
    try {
      return await run();
    } finally {
      console.info(
        `[verify-character] ${step} ${Date.now() - startedAt}ms character=${name}`,
      );
    }
  };

  // Case-insensitive match through the expression index, then the rows by id
  // with the history count.
  const loadByIds = (ids: string[]) =>
    db.character.findMany({
      where: { id: { in: ids } },
      include: withHistoryCount,
    });

  const insensitiveIds = (lowered: string[]) =>
    db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Character" WHERE lower("name") = ANY(${lowered}::text[])`;

  // Every exact lookup hits the unique index, so all of them run before
  // any case-insensitive scan.
  const exactName = await timed("exactName", () =>
    db.character.findUnique({
      where: { name },
      include: withHistoryCount,
    }),
  );
  if (exactName) return exactName;

  if (formerNames.length > 0) {
    const exactFormer = await timed("exactFormer", () =>
      db.character.findMany({
        where: { name: { in: formerNames } },
        include: withHistoryCount,
      }),
    );
    if (exactFormer.length > 0) return pick(exactFormer);
  }

  const insensitiveName = await timed("insensitiveName", async () => {
    const [match] = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Character" WHERE lower("name") = lower(${name}) LIMIT 1`;
    if (!match) return null;
    return (await loadByIds([match.id]))[0] ?? null;
  });
  if (insensitiveName || formerNames.length === 0) return insensitiveName;

  return timed("insensitiveFormer", async () => {
    const matches = await insensitiveIds(
      formerNames.map((former) => former.toLowerCase()),
    );
    if (matches.length === 0) return null;
    return pick(await loadByIds(matches.map((match) => match.id)));
  });
}
