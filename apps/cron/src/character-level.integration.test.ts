import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { liveLevelDateKey } from "@tibiarise/shared";

const url = process.env.TEST_DATABASE_URL;
if (url && !new URL(url).pathname.toLowerCase().includes("test"))
  throw new Error("Expected a test database");

test("ownership shares one lookup, respects coverage, daily cap and gaps", {
  skip: !url,
}, async (t) => {
  process.env.DATABASE_URL = url;
  const { prisma } = await import("@tibiarise/database");
  const { checkCharacterOwnership } = await import(
    "./check-character-ownership"
  );
  const original = process.env.TRACK_DAILY_LIMIT;
  const world = randomUUID();
  const owner = await prisma.user.create({
    data: { email: `${world}@example.test` },
  });
  const now = new Date("2026-12-28T12:00:00Z");
  t.mock.timers.enable({ apis: ["Date"], now });
  const calls: string[] = [];
  let failingName: string | undefined;
  let soldName: string | undefined;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const name = decodeURIComponent(url.split("/").at(-1) ?? "");
    calls.push(name);
    t.mock.timers.tick(1000);
    const traded = name === soldName;
    const firstAttempt = calls.filter((call) => call === name).length === 1;
    if (name === failingName || (traded && firstAttempt)) {
      return new Response(null, {
        status: 500,
        headers: { "Retry-After": "0" },
      });
    }
    return Response.json({
      character: { character: { name, world, level: 42, traded } },
    });
  });
  try {
    const make = (id: string, w = world) =>
      prisma.character.create({
        data: {
          id: id + world,
          name: id + world,
          level: 10,
          experience: 100n,
          world: w,
          verified: true,
          userId: owner.id,
        },
      });
    const one = await make("a");
    const two = await make("b");
    const ranked = await make("c");
    await make("d", `${world}-empty`);
    const snapshot = (characterId: string) =>
      prisma.dailyExperience.create({
        data: {
          characterId,
          world,
          dateKey: liveLevelDateKey(new Date()),
          date: new Date().toISOString(),
          level: 20,
          value: 200n,
        },
      });
    await snapshot(ranked.id);
    const run = async (limit?: number) => {
      calls.length = 0;
      if (limit === undefined) delete process.env.TRACK_DAILY_LIMIT;
      else process.env.TRACK_DAILY_LIMIT = String(limit);
      const result = await checkCharacterOwnership();
      assert.ok(result.success, result.message);
      assert.equal(result.failed, failingName ? 1 : 0);
      assert.equal(result.lapsed, soldName ? 1 : 0);
      assert.equal(calls.length, failingName ? 7 : soldName ? 5 : 4);
      assert.equal(new Set(calls).size, 4);
    };
    const history = () =>
      prisma.dailyCharacterLevel.findMany({
        where: { character: { userId: owner.id } },
        select: { characterId: true, dateKey: true, level: true },
      });
    await run();
    assert.deepEqual(await history(), []);
    await run(0);
    assert.deepEqual(await history(), []);
    await run(1);
    const first = [{ characterId: one.id, dateKey: "2026-12-29", level: 42 }];
    assert.deepEqual(await history(), first);
    await run(1);
    assert.deepEqual(await history(), first);
    await snapshot(two.id);
    await run(10);
    assert.deepEqual(await history(), first);
    t.mock.timers.tick(86400000);
    await snapshot(ranked.id);
    // Only one character is eligible. Four attempts consume one daily slot.
    await snapshot(two.id);
    failingName = one.name;
    await run(1);
    assert.equal(calls.filter((name) => name === one.name).length, 4);
    assert.deepEqual(await history(), first);
    failingName = undefined;
    await run(1);
    assert.deepEqual(await history(), first);
    assert.equal(
      await prisma.dailyExperience.count({
        where: { character: { userId: owner.id } },
      }),
      4,
    );

    // A transient error must not prevent ownership from detecting a sale.
    t.mock.timers.tick(86400000);
    await snapshot(ranked.id);
    await snapshot(two.id);
    soldName = one.name;
    await run(1);
    const sold = await prisma.character.findUniqueOrThrow({
      where: { id: one.id },
    });
    assert.equal(sold.userId, null);
    assert.equal(sold.verified, false);
    assert.equal(sold.lapsedOwnerId, owner.id);
    assert.equal(
      await prisma.dailyCharacterLevel.count({
        where: { characterId: one.id },
      }),
      1,
    );
  } finally {
    if (original === undefined) delete process.env.TRACK_DAILY_LIMIT;
    else process.env.TRACK_DAILY_LIMIT = original;
    await prisma.dailyExperience.deleteMany({
      where: { character: { userId: owner.id } },
    });
    await prisma.character.deleteMany({
      where: { world: { in: [world, `${world}-empty`] } },
    });
    await prisma.user.delete({ where: { id: owner.id } });
  }
});

test("rename carries levels and keeps the survivor on ties", {
  skip: !url,
}, async () => {
  process.env.DATABASE_URL = url;
  const { prisma } = await import("@tibiarise/database");
  const { mergeCharacterRows } = await import("./merge-renamed-characters");
  const world = randomUUID();
  const make = () =>
    prisma.character.create({
      data: { name: randomUUID(), world, level: 10, experience: 100n },
    });
  try {
    const a = await make();
    const b = await make();
    const observedAt = new Date("2026-01-01T10:00:00Z");
    await prisma.dailyCharacterLevel.createMany({
      data: [
        { characterId: a.id, dateKey: "2026-01-02", level: 10, observedAt },
        { characterId: b.id, dateKey: "2026-01-02", level: 11, observedAt },
        {
          characterId: b.id,
          dateKey: "2026-01-03",
          level: 12,
          observedAt: new Date(+observedAt + 86400000),
        },
      ],
    });
    await mergeCharacterRows({
      survivorId: a.id,
      absorbedId: b.id,
      name: b.name,
      world,
      formerNames: [a.name],
    });
    const rows = await prisma.dailyCharacterLevel.findMany({
      where: { characterId: a.id },
      orderBy: { dateKey: "asc" },
    });
    assert.deepEqual(
      rows.map((r) => r.level),
      [10, 12],
    );
  } finally {
    await prisma.character.deleteMany({ where: { world } });
  }
});
