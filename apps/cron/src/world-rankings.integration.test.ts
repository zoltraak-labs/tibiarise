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
    value = 1_000_000,
  ) =>
    prisma.dailyExperience.create({
      data: {
        characterId,
        dateKey,
        date: serverSaveAt(dateKey).toISOString(),
        value: BigInt(value),
        level: 100,
        xpGained: BigInt(xpGained),
        spanDays,
        world,
      },
    });
  try {
    // Baselines on the day before the closed cycle.
    for (const character of [alpha, bravo, delta]) {
      await row(character.id, addDays(closed, -1), 0);
    }
    // Charlie missed the day before: its baseline is three cycles back.
    await row(charlie.id, addDays(closed, -3), 0);
    // Alpha: 100 on the closed cycle, 500 two cycles earlier.
    await row(alpha.id, closed, 100, 1, 1_000_100);
    await row(alpha.id, addDays(closed, -2), 500, 2, 999_500);
    // Bravo: 300 on the closed cycle.
    await row(bravo.id, closed, 300, 1, 1_000_300);
    // Charlie: 900 over the cycles since its baseline: in weekly, not daily.
    await row(charlie.id, closed, 900, 3, 1_000_900);
    // Delta: lost XP, never ranked.
    await row(delta.id, closed, -50, 1, 999_950);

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
    // Delta gains on the day before the closed cycle: weekly only.
    await row(delta.id, addDays(closed, -2), 0, 1, 1_000_000);
    await prisma.dailyExperience.update({
      where: {
        characterId_dateKey: {
          characterId: delta.id,
          dateKey: addDays(closed, -1),
        },
      },
      data: { value: BigInt(1_005_000) },
    });
    await prisma.dailyExperience.update({
      where: {
        characterId_dateKey: { characterId: delta.id, dateKey: closed },
      },
      data: { value: BigInt(1_004_000) },
    });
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

test("rankings join a renamed character's old-name row and skip gains that start before the window", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");
  const { computeWorldRankings } = await import("./world-rankings");
  const { addDays, serverSaveAt } = await import("@tibiarise/shared");

  const suffix = randomUUID().slice(0, 8);
  const world = `Renameworld${suffix}`;
  const now = new Date("2026-08-20T12:00:00.000Z");
  const closed = "2026-08-20";
  const base = 300_000_000_000;
  const character = (name: string, formerNames: string[] = []) =>
    prisma.character.create({
      data: {
        name: `${name} ${suffix}`,
        world,
        level: 2500,
        experience: BigInt(base),
        vocation: "Druid",
        formerNames: formerNames.map((former) => `${former} ${suffix}`),
      },
    });
  const snap = (
    characterId: string,
    dateKey: string,
    value: number,
    xpGained: number,
    spanDays = 1,
  ) =>
    prisma.dailyExperience.create({
      data: {
        characterId,
        dateKey,
        date: serverSaveAt(dateKey).toISOString(),
        value: BigInt(value),
        level: 2500,
        xpGained: BigInt(xpGained),
        spanDays,
        world,
      },
    });

  // Drakcule case: "Old" was renamed to "New". The old-name row kept the
  // history up to the rename; the new-name row holds the history before the
  // previous rename and from the latest one on. Its first snapshot after the
  // gap stores the gain across the whole gap.
  const oldRow = await character("Old");
  const newRow = await character("New", ["Old"]);
  // Steady: no rename, continuous history.
  const steady = await character("Steady");
  // Gap: stopped long ago and came back inside the month, no other row.
  const gap = await character("Gap");
  // Reused: another person took the old name and kept playing under it.
  const reusedOld = await character("Reused");
  const reusedNew = await character("Renamed", ["Reused"]);
  // Chain: "First" became "Second", then "Third". Only the middle row lists
  // "First", and only the newest lists "Second".
  const first = await character("First");
  const second = await character("Second", ["First"]);
  const third = await character("Third", ["Second"]);
  // Unlisted: renamed like "Old" to "New", but the new row does not list the
  // old name as a former name.
  const unlistedOld = await character("Unlisted Old");
  const unlistedNew = await character("Unlisted New");

  try {
    // Old-name row: daily snapshots from before the month up to the rename.
    let value = base;
    for (let day = -40; day <= -8; day++) {
      const before = value;
      value += 200_000_000;
      await snap(
        oldRow.id,
        addDays(closed, day),
        value,
        day === -40 ? 0 : value - before,
      );
    }
    const oldAtWindowStart = base + 200_000_000 * (-31 + 41);
    // New-name row: history before the old name, then back after the rename.
    await snap(newRow.id, addDays(closed, -60), base - 5_000_000_000, 0);
    await snap(
      newRow.id,
      addDays(closed, -7),
      value + 250_000_000,
      value + 250_000_000 - (base - 5_000_000_000),
      53,
    );
    for (let day = -6; day <= 0; day++) {
      await snap(
        newRow.id,
        addDays(closed, day),
        value + 250_000_000 + 300_000_000 * (day + 7),
        300_000_000,
      );
    }
    const newAtEnd = value + 250_000_000 + 300_000_000 * 7;

    for (let day = -35; day <= 0; day++) {
      await snap(
        steady.id,
        addDays(closed, day),
        base + 100_000_000 * (day + 35),
        day === -35 ? 0 : 100_000_000,
      );
    }

    await snap(gap.id, addDays(closed, -50), base, 0);
    await snap(
      gap.id,
      addDays(closed, -3),
      base + 20_000_000_000,
      20_000_000_000,
      47,
    );
    await snap(gap.id, addDays(closed, -2), base + 20_100_000_000, 100_000_000);
    await snap(gap.id, addDays(closed, -1), base + 20_200_000_000, 100_000_000);
    await snap(gap.id, closed, base + 20_300_000_000, 100_000_000);

    for (let day = -35; day <= 0; day++) {
      await snap(
        reusedOld.id,
        addDays(closed, day),
        base + 50_000_000 * (day + 35),
        day === -35 ? 0 : 50_000_000,
      );
      await snap(
        reusedNew.id,
        addDays(closed, day),
        base + 70_000_000 * (day + 35),
        day === -35 ? 0 : 70_000_000,
      );
    }

    // First: up to closed-20. Second: closed-19 to closed-10. Third: from
    // closed-9, with the gap gain stored on its first snapshot.
    for (let day = -40; day <= -20; day++) {
      await snap(
        first.id,
        addDays(closed, day),
        base + 10_000_000 * (day + 40),
        day === -40 ? 0 : 10_000_000,
      );
    }
    for (let day = -19; day <= -10; day++) {
      await snap(
        second.id,
        addDays(closed, day),
        base + 10_000_000 * (day + 40),
        10_000_000,
      );
    }
    await snap(
      third.id,
      addDays(closed, -9),
      base + 10_000_000 * 31,
      10_000_000 * 12,
      12,
    );
    for (let day = -8; day <= 0; day++) {
      await snap(
        third.id,
        addDays(closed, day),
        base + 10_000_000 * (day + 40),
        10_000_000,
      );
    }

    // Same shape as Old/New, without the former-name link.
    value = base + 1_000_000_000;
    for (let day = -58; day <= -8; day++) {
      const before = value;
      value += 150_000_000;
      await snap(
        unlistedOld.id,
        addDays(closed, day),
        value,
        day === -40 ? 0 : value - before,
      );
    }
    const unlistedAtWindowStart =
      base + 1_000_000_000 + 150_000_000 * (-31 + 59);
    await snap(unlistedNew.id, addDays(closed, -60), base - 4_000_000_000, 0);
    await snap(
      unlistedNew.id,
      addDays(closed, -7),
      value + 180_000_000,
      value + 180_000_000 - (base - 4_000_000_000),
      53,
    );
    for (let day = -6; day <= 0; day++) {
      await snap(
        unlistedNew.id,
        addDays(closed, day),
        value + 180_000_000 + 160_000_000 * (day + 7),
        160_000_000,
      );
    }
    const unlistedAtEnd = value + 180_000_000 + 160_000_000 * 7;

    const result = await computeWorldRankings({ db: prisma, now });
    assert.equal(result.success, true);
    const read = async (period: string) =>
      Object.fromEntries(
        (
          await prisma.worldRanking.findMany({
            where: { world, period },
            orderBy: { rank: "asc" },
          })
        ).map((r) => [r.characterName, Number(r.experienceGained)]),
      );
    const monthly = await read("monthly");
    const weekly = await read("weekly");

    // The month uses the old-name row as baseline.
    assert.equal(monthly[`${"New"} ${suffix}`], newAtEnd - oldAtWindowStart);
    // The old-name row is not ranked on its own.
    assert.equal(monthly[`${"Old"} ${suffix}`], undefined);
    // Continuous character: unchanged.
    assert.equal(monthly[`${"Steady"} ${suffix}`], 100_000_000 * 31);
    // Gap that began before the window: only the gains measured inside it.
    assert.equal(monthly[`${"Gap"} ${suffix}`], 300_000_000);
    // A chain of renames lands on the newest name.
    assert.equal(monthly[`${"Third"} ${suffix}`], 10_000_000 * 31);
    assert.equal(monthly[`${"First"} ${suffix}`], undefined);
    assert.equal(monthly[`${"Second"} ${suffix}`], undefined);
    // Without the former-name link, the gap's snapshots join the rows.
    assert.equal(
      monthly[`${"Unlisted New"} ${suffix}`],
      unlistedAtEnd - unlistedAtWindowStart,
    );
    assert.equal(monthly[`${"Unlisted Old"} ${suffix}`], undefined);
    // A reused name is a different person: rows stay apart.
    assert.equal(monthly[`${"Renamed"} ${suffix}`], 70_000_000 * 31);
    assert.equal(monthly[`${"Reused"} ${suffix}`], 50_000_000 * 31);

    // Weekly: the cycles after the window start, on the new-name row. The
    // rename cycle itself ends on the window start and stays out.
    assert.equal(weekly[`${"New"} ${suffix}`], 300_000_000 * 7);
    assert.equal(weekly[`${"Old"} ${suffix}`], undefined);
  } finally {
    await prisma.worldRanking.deleteMany({ where: { world } });
    await prisma.worldRankingRun.deleteMany({ where: { world } });
    await prisma.dailyExperience.deleteMany({ where: { world } });
    await prisma.character.deleteMany({ where: { world } });
    await prisma.$disconnect();
  }
});
