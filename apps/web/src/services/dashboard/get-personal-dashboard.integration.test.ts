import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { addDays, comparisonWeek, lastServerSaveDay } from "@tibiarise/shared";

const url = process.env.TEST_DATABASE_URL;
if (url && !new URL(url).pathname.toLowerCase().includes("test"))
  throw new Error("Expected a test database");

test("personal dashboard reads highscore, outside and empty characters", {
  skip: !url,
}, async (t) => {
  process.env.DATABASE_URL = url;
  process.env.TIBIA_DATA_API_URL = "http://127.0.0.1:9";
  const { prisma } = await import("@tibiarise/database");
  const { getPersonalDashboard } = await import("./get-personal-dashboard");
  const { levelXp } = await import("@/domains/dashboard/estimate");

  const now = new Date("2026-12-29T14:00:00Z");
  const today = lastServerSaveDay(now);
  const world = randomUUID();
  const user = await prisma.user.create({
    data: { email: `${world}@example.test` },
  });
  const viewer = {
    userId: user.id,
    email: user.email,
    riselings: false,
    now,
  };
  const owned = (name: string, level: number) =>
    prisma.character.create({
      data: {
        name: `${name} ${world}`,
        world,
        level,
        experience: BigInt(levelXp(level)),
        vocation: "Elite Knight",
        userId: user.id,
        verified: true,
        verifiedAt: new Date("2026-12-01T12:00:00Z"),
      },
    });
  const ids: string[] = [];
  t.after(async () => {
    await prisma.profitEntry.deleteMany({
      where: { characterId: { in: ids } },
    });
    await prisma.dailyExperience.deleteMany({
      where: { characterId: { in: ids } },
    });
    await prisma.character.deleteMany({ where: { id: { in: ids } } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  });

  assert.equal(await getPersonalDashboard(viewer), null);

  const ranked = await owned("Ranked", 800);
  const outside = await owned("Outside", 187);
  ids.push(ranked.id, outside.id);

  await prisma.dailyExperience.createMany({
    data: Array.from({ length: 10 }, (_, i) => {
      const dateKey = addDays(today, i - 9);
      return {
        characterId: ranked.id,
        world,
        dateKey,
        date: `${dateKey}T12:00:00.000Z`,
        level: 800,
        value: BigInt(levelXp(800) + i * 1_000_000),
      };
    }),
  });
  await prisma.weeklyCharacterRange.create({
    data: {
      characterId: ranked.id,
      weekStart: comparisonWeek(now).weekStart,
      asOfKey: today,
      computedAt: now,
      weeklyXp: BigInt(5_000_000),
      level: 800,
      bandPct: 10,
      anyVocation: false,
      cohortSize: 200,
      insufficient: false,
      position: 20,
      percentile: 0.1,
      distribution: Array(24).fill(1),
      characterBar: 2,
    },
  });
  await prisma.profitEntry.create({
    data: {
      characterId: outside.id,
      huntName: "Banuta",
      huntDate: new Date("2026-12-28T12:00:00Z"),
      huntDuration: 60,
      xpGained: BigInt(500_000),
      profit: BigInt(1000),
      netProfit: BigInt(1000),
      preyCardsUsed: 0,
      boostsValue: 0,
      tibiaCoinValue: BigInt(0),
    },
  });

  const high = await getPersonalDashboard({ ...viewer, selectedId: ranked.id });
  assert.ok(high);
  assert.equal(high.highscore, true);
  assert.equal(high.estimated, false);
  assert.equal(high.outside, null);
  assert.equal(high.characters.length, 2);
  assert.equal(high.hunts.total, 0);
  assert.ok(high.range && high.range !== "error");
  assert.equal(high.range.position, 20);
  assert.equal(high.range.fromLevel, 720);
  assert.equal(high.range.toLevel, 880);

  const low = await getPersonalDashboard({ ...viewer, selectedId: outside.id });
  assert.ok(low);
  assert.equal(low.highscore, false);
  assert.equal(low.estimated, true);
  assert.equal(low.xp, levelXp(187) + 500_000);
  assert.equal(low.range, null);
  assert.equal(low.weekXp, null);
  assert.ok(low.steps.every((step) => step.minutesMissing === null));
  assert.equal(
    await prisma.dailyExperience.count({ where: { characterId: outside.id } }),
    0,
  );

  // Numbers typed by another account are not this owner's.
  await prisma.characterDashboardSetting.create({
    data: {
      characterId: outside.id,
      userId: "previous-owner",
      goalLevel: 900,
      exactXp: BigInt(levelXp(187) + 9),
      exactXpAt: now,
    },
  });
  const after = await getPersonalDashboard({
    ...viewer,
    selectedId: outside.id,
  });
  assert.equal(after?.xp, levelXp(187) + 500_000);
  assert.equal(after?.goal.level, 200);

  // A stranger's character id falls back to one of the account.
  const other = await getPersonalDashboard({ ...viewer, selectedId: "nope" });
  assert.ok(other && ids.includes(other.character.id));
});
