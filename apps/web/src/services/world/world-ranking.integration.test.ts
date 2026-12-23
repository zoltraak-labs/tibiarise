import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

test("world ranking reads the stored table and falls back to the live query", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma, replaceWorldRanking } = await import("@tibiarise/database");
  const { loadAllWorldsRanking, loadWorldRanking } = await import(
    "./load-world-ranking"
  );
  const { addDays, closedSnapshotDateKey, serverSaveAt } = await import(
    "@tibiarise/shared"
  );

  const world = `Fallback${randomUUID().slice(0, 8)}`;
  const toKey = closedSnapshotDateKey();
  const character = await prisma.character.create({
    data: {
      name: `Live ${world}`,
      world,
      level: 150,
      experience: BigInt(5),
      vocation: "Druid",
    },
  });
  try {
    // The day before the closed cycle is the baseline of the daily gain.
    await prisma.dailyExperience.create({
      data: {
        characterId: character.id,
        dateKey: addDays(toKey, -1),
        date: serverSaveAt(addDays(toKey, -1)).toISOString(),
        value: BigInt(8766),
        level: 150,
        xpGained: BigInt(0),
        spanDays: 1,
        world,
      },
    });
    await prisma.dailyExperience.create({
      data: {
        characterId: character.id,
        dateKey: toKey,
        date: serverSaveAt(toKey).toISOString(),
        value: BigInt(10000),
        level: 150,
        xpGained: BigInt(1234),
        spanDays: 1,
        world,
      },
    });

    // No stored rows yet: the live aggregate answers.
    const live = await loadWorldRanking(world, "daily");
    assert.equal(live.topGainers.length, 1);
    assert.equal(live.topGainers[0].experienceGained, 1234);
    assert.equal(live.topGainers[0].vocation, "Druid");

    // Once the job stored a ranking, the table wins, same output shape.
    await replaceWorldRanking(prisma, {
      world,
      period: "daily",
      toKey,
      sourceUpdatedAt: null,
      rows: [
        {
          characterId: character.id,
          characterName: character.name,
          vocation: "Druid",
          world,
          experienceGained: BigInt(9999),
          level: 150,
        },
      ],
    });
    const stored = await loadWorldRanking(world, "daily");
    assert.equal(stored.topGainers[0].experienceGained, 9999);
    assert.deepEqual(Object.keys(stored), Object.keys(live));
    assert.deepEqual(
      Object.keys(stored.topGainers[0]),
      Object.keys(live.topGainers[0]),
    );

    // "All worlds" merges the stored tables of the newest cycle only.
    const row = (name: string, gained: bigint) => ({
      characterId: `${name}-${character.id}`,
      characterName: `${name} ${world}`,
      vocation: "Druid",
      world: `${world}-${name}`,
      experienceGained: gained,
      level: 150,
    });
    const huge = BigInt(10) ** BigInt(15);
    for (const [name, gained, key] of [
      ["low", huge, toKey],
      ["high", huge * BigInt(2), toKey],
      ["old", huge * BigInt(3), addDays(toKey, -1)],
    ] as const) {
      await replaceWorldRanking(prisma, {
        world: `${world}-${name}`,
        period: "daily",
        toKey: key,
        sourceUpdatedAt: null,
        rows: [row(name, gained)],
      });
    }
    const all = await loadAllWorldsRanking("daily");
    assert.deepEqual(
      all.topGainers
        .filter((gainer) => gainer.world?.startsWith(world))
        .map((gainer) => gainer.world),
      [`${world}-high`, `${world}-low`, world],
    );

    // A computed-but-empty ranking is not a reason to fall back.
    await replaceWorldRanking(prisma, {
      world,
      period: "weekly",
      toKey,
      sourceUpdatedAt: null,
      rows: [],
    });
    const empty = await loadWorldRanking(world, "weekly");
    assert.equal(empty.topGainers.length, 0);
  } finally {
    await prisma.worldRanking.deleteMany({
      where: { world: { startsWith: world } },
    });
    await prisma.worldRankingRun.deleteMany({
      where: { world: { startsWith: world } },
    });
    await prisma.dailyExperience.deleteMany({ where: { world } });
    await prisma.character.deleteMany({ where: { world } });
    await prisma.$disconnect();
  }
});
