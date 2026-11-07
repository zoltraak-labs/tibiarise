import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

test("rankings job orders gainers, applies spanDays rules and replaces atomically", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma, replaceWorldRanking } = await import("@tibiarise/database");
  const { computeWorldRankings } = await import("./world-rankings");
  const { addDays, serverSaveAt } = await import("@tibiarise/shared");

  const suffix = randomUUID().slice(0, 8);
  const world = `Rankworld${suffix}`;
  const now = new Date("2026-08-20T12:00:00.000Z");
  const closed = "2026-08-20";
  const names = ["Alpha", "Bravo", "Charlie", "Delta"].map(
    (name) => `${name} ${suffix}`,
  );
  const characters = await Promise.all(
    names.map((name, index) =>
      prisma.character.create({
        data: {
          name,
          world,
          level: 100 + index,
          experience: BigInt(1_000_000),
          vocation: "Knight",
        },
      }),
    ),
  );
  const [alpha, bravo, charlie, delta] = characters;
  const row = (
    characterId: string,
    dateKey: string,
    xpGained: number,
    spanDays = 1,
  ) =>
    prisma.dailyExperience.create({
      data: {
        characterId,
        dateKey,
        date: serverSaveAt(dateKey).toISOString(),
        value: BigInt(1_000_000),
        level: 100,
        xpGained: BigInt(xpGained),
        spanDays,
        world,
      },
    });
  try {
    // Alpha: 100 on the closed cycle, 500 two cycles earlier.
    await row(alpha.id, closed, 100);
    await row(alpha.id, addDays(closed, -2), 500);
    // Bravo: 300 on the closed cycle.
    await row(bravo.id, closed, 300);
    // Charlie: 900 but measured over 3 cycles: excluded from daily only.
    await row(charlie.id, closed, 900, 3);
    // Delta: lost XP, never ranked.
    await row(delta.id, closed, -50);

    const result = await computeWorldRankings({ db: prisma, now });
    assert.equal(result.success, true);
    assert.deepEqual(result.failed, []);

    const read = async (period: string) =>
      (
        await prisma.worldRanking.findMany({
          where: { world, period },
          orderBy: { rank: "asc" },
        })
      ).map((r) => [r.rank, r.characterName, Number(r.experienceGained)]);

    assert.deepEqual(await read("daily"), [
      [1, names[1], 300],
      [2, names[0], 100],
    ]);
    assert.deepEqual(await read("weekly"), [
      [1, names[2], 900],
      [2, names[0], 600],
      [3, names[1], 300],
    ]);
    assert.equal((await read("monthly")).length, 3);
    const run = await prisma.worldRankingRun.findUnique({
      where: { world_period: { world, period: "daily" } },
    });
    assert.equal(run?.toKey, closed);

    // Running again replaces rows instead of piling them up.
    await row(delta.id, addDays(closed, -1), 5_000);
    await computeWorldRankings({ db: prisma, now });
    assert.equal((await read("weekly")).length, 4);
    assert.equal(
      await prisma.worldRanking.count({ where: { world } }),
      2 + 4 + 4,
    );

    // A failed replacement leaves the previous ranking untouched.
    const before = await read("daily");
    await assert.rejects(
      replaceWorldRanking(prisma, {
        world,
        period: "daily",
        toKey: closed,
        sourceUpdatedAt: null,
        rows: [
          {
            characterId: alpha.id,
            characterName: null as unknown as string,
            vocation: null,
            world,
            experienceGained: BigInt(1),
            level: 1,
          },
        ],
      }),
    );
    assert.deepEqual(await read("daily"), before);
  } finally {
    await prisma.worldRanking.deleteMany({ where: { world } });
    await prisma.worldRankingRun.deleteMany({ where: { world } });
    await prisma.dailyExperience.deleteMany({ where: { world } });
    await prisma.character.deleteMany({ where: { world } });
    await prisma.$disconnect();
  }
});
