import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { computeWeeklyRange } from "./weekly-range";

const url = process.env.TEST_DATABASE_URL;
if (url && !new URL(url).pathname.toLowerCase().includes("test"))
  throw new Error("Expected a test database");

test("weekly publication uses both endpoints, retains eight weeks, and preserves the last complete result", {
  skip: !url,
}, async () => {
  process.env.DATABASE_URL = url;
  const { prisma } = await import("@tibiarise/database");
  const world = randomUUID();
  const now = new Date("2026-12-28T10:30:00Z");
  const weekStart = "2026-12-27",
    asOfKey = "2026-12-28";
  const ids = Array.from({ length: 101 }, () => randomUUID());
  const target = ids[0];
  const read = () =>
    prisma.weeklyCharacterRange.findUniqueOrThrow({
      where: { characterId_weekStart: { characterId: target, weekStart } },
      include: { neighbours: { orderBy: { slot: "asc" } } },
    });
  try {
    await prisma.character.createMany({
      data: ids.map((id) => ({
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
        cohortSize: 1,
        insufficient: true,
      })),
    });
    assert.deepEqual(await computeWeeklyRange([world], now), {
      published: true,
      count: 100,
    });
    const row = await read();
    assert.equal(row.weeklyXp, 50n);
    assert.equal(row.level, 100);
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
    assert.equal((await computeWeeklyRange([world], later)).count, 99);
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
    await prisma.$disconnect();
  }
});
