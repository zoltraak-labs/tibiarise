import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

test("pet-feed feeds a closed cycle once, however often it runs", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  process.env.RISELINGS_ENABLED = "true";
  const { prisma } = await import("@tibiarise/database");
  const { runPetFeed } = await import("./pet-feed");
  const { addDays, serverSaveAt } = await import("@tibiarise/shared");

  const suffix = randomUUID().slice(0, 8);
  const now = new Date("2026-08-20T12:00:00.000Z");
  const closed = "2026-08-20";
  const user = await prisma.user.create({
    data: { email: `pet-feed-${suffix}@example.test` },
  });
  try {
    const character = await prisma.character.create({
      data: {
        name: `Pet Feeder ${suffix}`,
        world: "Antica",
        level: 100,
        experience: BigInt(1_000_000),
        userId: user.id,
        verified: true,
        verifiedAt: new Date("2026-08-01T00:00:00.000Z"),
      },
    });
    for (let back = 10; back >= 0; back -= 1) {
      const dateKey = addDays(closed, -back);
      await prisma.dailyExperience.create({
        data: {
          characterId: character.id,
          dateKey,
          date: serverSaveAt(dateKey).toISOString(),
          value: BigInt(1_000_000 + (10 - back) * 50_000),
          level: 100,
          xpGained: BigInt(50_000),
          spanDays: 1,
          streak: 10 - back + 1,
        },
      });
    }
    // Imported screenshots never feed the pet; a live level up does.
    const inCycle = serverSaveAt(addDays(closed, -1));
    await prisma.characterEvent.createMany({
      data: [
        {
          characterId: character.id,
          type: "LEVEL_UP",
          occurredAt: new Date(inCycle.getTime() + 3_600_000),
          backfill: true,
        },
        {
          characterId: character.id,
          type: "LEVEL_UP",
          occurredAt: new Date(inCycle.getTime() + 7_200_000),
          backfill: false,
        },
      ],
    });
    const pet = await prisma.pet.create({
      data: {
        userId: user.id,
        species: "brie",
        hatchedAt: new Date(addDays(closed, -3) + "T12:00:00.000Z"),
      },
    });

    await runPetFeed({ now });
    const first = await prisma.pet.findUniqueOrThrow({
      where: { id: pet.id },
      include: { feeds: { orderBy: { cycleDate: "asc" } } },
    });
    // Hatched on the 17th: the 18th, 19th and 20th feed, the 17th does not.
    assert.equal(first.feeds.length, 3);
    assert.ok(first.sparks > 0);
    assert.equal(
      first.sparks,
      first.feeds.reduce((sum, feed) => sum + feed.sparks, 0),
    );
    const last = first.feeds.at(-1);
    assert.equal(last?.cycleDate.toISOString().slice(0, 10), closed);
    // Presence 10, performance 5, streak 11/7 = 1, one live level up = 1.
    assert.deepEqual(last?.breakdown, {
      presence: 10,
      performance: 5,
      companion: 1,
      streak: 1,
    });

    await runPetFeed({ now });
    await runPetFeed({ now });
    const again = await prisma.pet.findUniqueOrThrow({
      where: { id: pet.id },
      include: { feeds: true },
    });
    assert.equal(again.feeds.length, 3);
    assert.equal(again.sparks, first.sparks);
  } finally {
    const owned = { character: { name: { contains: suffix } } };
    await prisma.dailyExperience.deleteMany({ where: owned });
    await prisma.character.deleteMany({
      where: { name: { contains: suffix } },
    });
    await prisma.user.delete({ where: { id: user.id } });
  }
});

test("pet-feed does nothing while RISELINGS_ENABLED is off", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  process.env.RISELINGS_ENABLED = "false";
  const { runPetFeed } = await import("./pet-feed");
  const result = await runPetFeed({
    now: new Date("2026-08-20T12:00:00.000Z"),
  });
  assert.equal(result.skipped, true);
});
