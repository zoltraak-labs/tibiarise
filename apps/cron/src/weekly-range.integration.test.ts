import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const url = process.env.TEST_DATABASE_URL;
if (url && !new URL(url).pathname.toLowerCase().includes("test"))
  throw new Error("Expected a test database");

test("weekly publication uses both endpoints, retains eight weeks, and preserves the last complete result", {
  skip: !url,
}, async () => {
  process.env.DATABASE_URL = url;
  const { computeWeeklyRange } = await import("./weekly-range");
  const { prisma } = await import("@tibiarise/database");
  const world = randomUUID();
  const now = new Date("2026-12-28T10:30:00Z");
  const weekStart = "2026-12-27",
    asOfKey = "2026-12-28";
  const ids = Array.from({ length: 101 }, () => randomUUID());
  const target = ids[0];
  const user = await prisma.user.create({
    data: { email: `${world}@example.test` },
  });
  const read = () =>
    prisma.weeklyCharacterRange.findUniqueOrThrow({
      where: { characterId_weekStart: { characterId: target, weekStart } },
      include: { neighbours: { orderBy: { slot: "asc" } } },
    });
  try {
    await prisma.character.createMany({
      data: ids.map((id, i) => ({
        verified: i === 0 || i === 1 || i === 100,
        userId: i === 0 || i === 2 || i === 100 ? user.id : null,
        id,
        name: id,
        world,
        level: 300,
        vocation: "Elite Knight",
        experience: 0n,
      })),
    });
    await prisma.dailyExperience.createMany({
      data: ids.flatMap((characterId, i) =>
        (i === 100 ? [asOfKey] : [weekStart, asOfKey]).map((dateKey) => ({
          characterId,
          dateKey,
          date: dateKey,
          level: 100,
          world,
          value: dateKey === weekStart ? 1000n : 1050n - BigInt(i),
          xpGained: 9000n,
        })),
      ),
    });
    await prisma.weeklyCharacterRange.createMany({
      data: ["2026-10-25", "2026-11-01"].map((day) => ({
        characterId: target,
        weekStart: day,
        asOfKey: day,
        computedAt: now,
        weeklyXp: 1n,
        level: 90,
        bandPct: 10,
        anyVocation: false,
        characterBar: 12,
        distribution: Array(24).fill(0),
        cohortSize: 1,
        insufficient: true,
      })),
    });
    assert.deepEqual(await computeWeeklyRange([world], now), {
      published: true,
      count: 1,
    });
    const row = await read();
    assert.equal(row.weeklyXp, 50n);
    assert.equal(row.level, 100);
    assert.deepEqual(
      row.neighbours.map((n) => n.weeklyXp),
      [49n, 48n],
    );
    assert.equal(row.characterBar, 23);
    assert.equal(row.distribution.length, 24);
    assert.equal(
      row.distribution.reduce((sum, n) => sum + n, 0),
      100,
    );
    assert.equal(
      await prisma.weeklyCharacterRange.count({ where: { weekStart } }),
      1,
    );
    await prisma.character.update({
      where: { id: ids[2] },
      data: { verified: true },
    });
    assert.equal(
      await prisma.weeklyCharacterRange.count({ where: { weekStart } }),
      1,
    );
    assert.equal(row.cohortSize, 100);
    assert.equal(row.position, 1);
    assert.equal(row.percentile, 0.01);
    assert.deepEqual(
      row.neighbours.map((n) => n.neighbourId),
      ids.slice(1, 3),
    );
    assert.equal(
      await prisma.weeklyCharacterRange.count({
        where: { characterId: target },
      }),
      2,
    );
    assert.equal(
      await prisma.weeklyCharacterRange.count({
        where: { characterId: ids[100] },
      }),
      0,
    );
    await prisma.dailyExperience.deleteMany({
      where: { characterId: ids[1], dateKey: weekStart },
    });
    const later = new Date(+now + 60000);
    assert.equal(
      (await computeWeeklyRange([world, "missing"], later)).published,
      false,
    );
    assert.deepEqual(await read(), row);
    assert.equal((await computeWeeklyRange([world], later)).count, 2);
    const updated = await read();
    assert.equal(updated.insufficient, true);
    assert.equal(updated.position, null);
    assert.equal(updated.computedAt.getTime(), +later);
    assert.equal(
      await prisma.weeklyRangeNeighbour.count({ where: { weekStart } }),
      0,
    );
  } finally {
    await prisma.dailyExperience.deleteMany({ where: { world } });
    await prisma.character.deleteMany({ where: { world } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});

test("rename preserves weekly rows, redirects incoming slots and removes duplicates and self links", {
  skip: !url,
}, async () => {
  process.env.DATABASE_URL = url;
  const { prisma } = await import("@tibiarise/database");
  const { mergeCharacterRows } = await import("./merge-renamed-characters");
  const world = randomUUID();
  const a = randomUUID(),
    b = randomUUID(),
    c = randomUUID();
  const weekStart = "2026-12-27";
  try {
    await prisma.character.createMany({
      data: [a, b, c].map((id) => ({
        id,
        name: id,
        world,
        level: 100,
        experience: 10n,
      })),
    });
    const row = {
      weekStart,
      asOfKey: "2026-12-28",
      computedAt: new Date(),
      level: 100,
      bandPct: 10,
      characterBar: 12,
      distribution: Array(24).fill(0),
      cohortSize: 110,
      anyVocation: false,
      position: 10,
      insufficient: false,
    };
    await prisma.weeklyCharacterRange.createMany({
      data: [
        { ...row, characterId: a, weeklyXp: 10n },
        { ...row, characterId: b, weeklyXp: 20n },
        { ...row, characterId: c, weeklyXp: 30n },
        { ...row, characterId: b, weekStart: "2026-12-20", weeklyXp: 40n },
      ],
    });
    await prisma.weeklyRangeNeighbour.createMany({
      data: [
        {
          weekStart,
          characterId: a,
          slot: 1,
          weeklyXp: 20n,
          neighbourId: b,
          position: 11,
        },
        {
          weekStart,
          characterId: c,
          slot: -1,
          weeklyXp: 20n,
          neighbourId: b,
          position: 9,
        },
        {
          weekStart,
          characterId: c,
          slot: -2,
          weeklyXp: 10n,
          neighbourId: a,
          position: 8,
        },
        {
          weekStart: "2026-12-20",
          characterId: b,
          slot: 1,
          weeklyXp: 30n,
          neighbourId: c,
          position: 11,
        },
      ],
    });
    await mergeCharacterRows({
      survivorId: a,
      absorbedId: b,
      name: b,
      world,
      formerNames: [a],
    });
    const history = await prisma.weeklyCharacterRange.findMany({
      where: { characterId: a },
      orderBy: { weekStart: "desc" },
      include: { neighbours: true },
    });
    assert.deepEqual(
      history.map((r) => r.weeklyXp),
      [10n, 40n],
    );
    assert.equal(history[0].neighbours.length, 0);
    assert.equal(history[1].neighbours[0].neighbourId, c);
    assert.equal(history[1].neighbours[0].weeklyXp, 30n);
    const nearby = await prisma.weeklyRangeNeighbour.findMany({
      where: { characterId: c },
    });
    assert.deepEqual(
      nearby.map((n) => [n.slot, n.neighbourId]),
      [[-1, a]],
    );
  } finally {
    await prisma.character.deleteMany({ where: { world } });
    await prisma.$disconnect();
  }
});
