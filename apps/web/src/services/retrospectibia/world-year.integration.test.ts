import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

test("every character of a world gets a different place for the same year", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");
  const { loadRetrospective } = await import("./load-retrospective");
  const { queryWorldYear } = await import("./world-year");

  const suffix = randomUUID().slice(0, 8);
  const world = `Yearworld${suffix}`;
  const now = new Date("2026-12-15T12:00:00.000Z");
  // XP of [March, August]. March rows predate the dateKey column, and the
  // order by August alone is the reverse of the order by the whole year.
  const gains = Array.from({ length: 12 }, (_, i) => [
    1_000 - i * 50,
    100 + i * 10,
  ]);
  const characters = await Promise.all(
    gains.map((_, i) =>
      prisma.character.create({
        data: {
          name: `Year ${i} ${suffix}`,
          world,
          level: 100,
          experience: BigInt(1),
          vocation: i % 2 ? "Elite Knight" : "Elder Druid",
        },
      }),
    ),
  );
  try {
    await prisma.dailyExperience.createMany({
      data: characters.flatMap((character, i) => [
        {
          characterId: character.id,
          date: "2026-03-10T03:00:00.000Z",
          dateKey: null,
          value: BigInt(1),
          level: 100,
          xpGained: BigInt(gains[i][0]),
          // An earlier world still counts for the character.
          world: i === 3 ? "Elsewhere" : world,
        },
        {
          characterId: character.id,
          date: "2026-08-10T09:00:00.000Z",
          dateKey: "2026-08-10",
          value: BigInt(2),
          level: 100,
          xpGained: BigInt(gains[i][1]),
          world,
        },
        {
          // Still open: nobody's total has it yet.
          characterId: character.id,
          date: "2026-12-15T11:30:00.000Z",
          dateKey: "2026-12-16",
          value: BigInt(3),
          level: 100,
          xpGained: BigInt(i * 1_000_000),
          world,
        },
      ]),
    });

    const places = [];
    for (const character of characters) {
      const story = await loadRetrospective(character.name, {
        viewerUserId: null,
        now,
        worldYear: (name) => queryWorldYear(prisma, name, now),
      });
      assert.equal(story.status, "ready");
      if (story.status !== "ready") return;
      const rank = story.cards.find((card) => card.id === "rank");
      assert.ok(rank?.id === "rank");
      assert.equal(rank.world.total, characters.length);
      places.push(rank.world.place);
    }
    assert.deepEqual(
      places,
      characters.map((_, i) => i + 1),
    );
  } finally {
    const ids = characters.map((character) => character.id);
    await prisma.dailyExperience.deleteMany({
      where: { characterId: { in: ids } },
    });
    await prisma.character.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  }
});
