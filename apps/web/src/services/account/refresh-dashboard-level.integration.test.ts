import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { liveLevelDateKey } from "@tibiarise/shared";

const url = process.env.TEST_DATABASE_URL;
if (url && !new URL(url).pathname.toLowerCase().includes("test"))
  throw new Error("Expected a test database");

test("dashboard visits share the interval across tabs, failures and level drops", {
  skip: !url,
}, async (t) => {
  process.env.DATABASE_URL = url;
  const { prisma } = await import("@tibiarise/database");
  const { refreshDashboardLevel } = await import("./refresh-dashboard-level");
  const previous = process.env.TRACK_VISIT_INTERVAL_MINUTES;
  delete process.env.TRACK_VISIT_INTERVAL_MINUTES;
  const world = randomUUID();
  const user = await prisma.user.create({
    data: { email: `${world}@example.test` },
  });
  const visit = () => refreshDashboardLevel(user.id);
  const now = new Date("2026-07-01T08:05:00Z");
  t.mock.timers.enable({ apis: ["Date"], now });
  const dateKey = liveLevelDateKey(now);
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    if (calls === 4) {
      // Ownership lapses while the old owner's HTTP request is in flight.
      await prisma.character.update({
        where: { name: world },
        data: { verified: false, userId: null, verifiedAt: null },
      });
    }
    if (calls === 2) return new Response(null, { status: 503 });
    return Response.json({
      character: { character: { name: world, world, level: 100 - calls } },
    });
  });
  try {
    const data = { world, level: 50, experience: BigInt(100) };
    const char = await prisma.character.create({
      data: {
        ...data,
        name: world,
        userId: user.id,
        verified: true,
        verifiedAt: now,
      },
    });
    const ranked = await prisma.character.create({
      data: { ...data, name: randomUUID() },
    });
    const snapshot = (characterId: string) =>
      prisma.dailyExperience.create({
        data: {
          characterId,
          world,
          dateKey,
          date: now.toISOString(),
          value: BigInt(100),
          level: 50,
        },
      });
    const history = () =>
      prisma.dailyCharacterLevel.findMany({
        where: { characterId: char.id },
        select: { level: true, dateKey: true },
      });
    await visit();
    assert.equal(calls, 0);
    await snapshot(ranked.id);
    await refreshDashboardLevel(randomUUID());
    assert.equal(calls, 0);
    await Promise.all([visit(), visit(), visit()]);
    assert.equal(calls, 1);
    assert.deepEqual(await history(), [{ level: 99, dateKey }]);
    t.mock.timers.tick(30 * 60_000 - 1);
    await visit();
    assert.equal(calls, 1);
    t.mock.timers.tick(1);
    await visit();
    await visit();
    assert.equal(calls, 2);
    assert.deepEqual(await history(), [{ level: 99, dateKey }]);
    process.env.TRACK_VISIT_INTERVAL_MINUTES = "5";
    t.mock.timers.tick(5 * 60_000);
    await visit();
    assert.equal(calls, 3);
    assert.deepEqual(await history(), [{ level: 97, dateKey }]);
    t.mock.timers.tick(5 * 60_000);
    await visit();
    assert.equal(calls, 4);
    assert.deepEqual(await history(), [{ level: 97, dateKey }]);
    await prisma.character.update({
      where: { id: char.id },
      data: { verified: true, userId: user.id, verifiedAt: new Date() },
    });
    await snapshot(char.id);
    t.mock.timers.tick(5 * 60_000);
    await visit();
    assert.equal(calls, 4);
  } finally {
    if (previous === undefined) delete process.env.TRACK_VISIT_INTERVAL_MINUTES;
    else process.env.TRACK_VISIT_INTERVAL_MINUTES = previous;
    await prisma.dailyExperience.deleteMany({ where: { world } });
    await prisma.character.deleteMany({ where: { world } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});
