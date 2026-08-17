import assert from "node:assert/strict";
import test from "node:test";
import {
  bossRanking,
  bossTimeline,
  huntConsistency,
  huntUsage,
  inferPartyKind,
  levelProgress,
  memberLevelProgression,
  memberXpContributions,
  mostRepeatedDrop,
  partyXpByDay,
  selectedPartyKind,
  sessionTotals,
  uniqueDrops,
} from "./index";

function member(name: string, values: Array<[string, number, number]>) {
  return {
    isLeader: false,
    character: {
      name,
      world: "Antica",
      level: values[values.length - 1]?.[2] ?? 1,
      vocation: "Elite Knight",
      dailyExperience: values.map(([date, value, level]) => ({
        date,
        value: String(value),
        level,
      })),
    },
  };
}

test("inferPartyKind treats short, frequent sessions as boss parties", () => {
  const bossSessions = Array.from({ length: 5 }, (_, i) => ({
    huntName: "Brachiodemon",
    huntDate: `2026-03-0${i + 1}`,
    duration: 12,
    loot: "0",
    supplies: "0",
    balance: "0",
    participants: 5,
  }));
  assert.equal(inferPartyKind(bossSessions), "BOSS");
});

test("inferPartyKind treats long sessions as xp parties", () => {
  const xpSessions = Array.from({ length: 5 }, (_, i) => ({
    huntName: "Jaded Roots",
    huntDate: `2026-03-0${i + 1}`,
    duration: 180,
    loot: "0",
    supplies: "0",
    balance: "0",
    participants: 4,
  }));
  assert.equal(inferPartyKind(xpSessions), "XP");
});

test("inferPartyKind defaults to xp when there isn't enough timed data", () => {
  assert.equal(inferPartyKind([]), "XP");
});

test("selectedPartyKind follows the dashboard choice and defaults old parties to xp", () => {
  assert.equal(selectedPartyKind("PROFIT"), "PROFIT");
  assert.equal(selectedPartyKind(undefined), "XP");
});

test("partyXpByDay sums gains across members per day", () => {
  const members = [
    member("Olen", [
      ["2026-03-01", 1_000, 8],
      ["2026-03-02", 1_500, 8],
    ]),
    member("Nyria", [
      ["2026-03-01", 2_000, 8],
      ["2026-03-02", 2_200, 8],
    ]),
  ];

  const days = partyXpByDay(members, 30);
  assert.equal(days.length, 1);
  assert.equal(days[0].xp, 500 + 200);
});

test("memberXpContributions ranks members by total gain and computes share", () => {
  const members = [
    member("Olen", [
      ["2026-03-01", 1_000, 8],
      ["2026-03-03", 1_900, 8],
    ]),
    member("Nyria", [
      ["2026-03-01", 1_000, 8],
      ["2026-03-03", 1_100, 8],
    ]),
  ];

  const contributions = memberXpContributions(members);
  assert.equal(contributions[0].name, "Olen");
  assert.equal(contributions[0].xp, 900);
  assert.equal(contributions[1].xp, 100);
  assert.ok(Math.abs(contributions[0].share - 0.9) < 1e-9);
});

test("memberLevelProgression reports level delta across the window", () => {
  const members = [
    member("Olen", [
      ["2026-03-01", 1_000, 8],
      ["2026-03-05", 5_000, 10],
    ]),
  ];

  const [progress] = memberLevelProgression(members);
  assert.equal(progress.fromLevel, 8);
  assert.equal(progress.level, 10);
  assert.equal(progress.levelsGained, 2);
});

test("levelProgress stays within [0, 1] and grows with experience", () => {
  assert.equal(levelProgress(0, 8), 0);
  const mid = levelProgress(experienceMidpoint(8), 8);
  assert.ok(mid > 0 && mid < 1);
});

function experienceMidpoint(level: number) {
  const floor = (50 / 3) * (level ** 3 - 6 * level ** 2 + 17 * level - 12);
  const ceiling =
    (50 / 3) *
    ((level + 1) ** 3 - 6 * (level + 1) ** 2 + 17 * (level + 1) - 12);
  return (floor + ceiling) / 2;
}

test("huntConsistency computes current and best streaks", () => {
  const points = [
    { date: "2026-03-01", xp: 100 },
    { date: "2026-03-02", xp: 0 },
    { date: "2026-03-03", xp: 50 },
    { date: "2026-03-04", xp: 50 },
    { date: "2026-03-05", xp: 50 },
  ];

  const summary = huntConsistency(points);
  assert.equal(summary.currentStreak, 3);
  assert.equal(summary.bestStreak, 3);
  assert.equal(summary.activeDays, 4);
});

test("sessionTotals aggregates count, minutes and balance", () => {
  const totals = sessionTotals([
    {
      huntName: "A",
      huntDate: "2026-03-01",
      duration: 60,
      loot: "0",
      supplies: "0",
      balance: "100",
      participants: 4,
    },
    {
      huntName: "B",
      huntDate: "2026-03-02",
      duration: 30,
      loot: "0",
      supplies: "0",
      balance: "-20",
      participants: 4,
    },
  ]);

  assert.equal(totals.count, 2);
  assert.equal(totals.minutes, 90);
  assert.equal(totals.balance, 80);
});

test("huntUsage ranks hunts by session count and computes gold/h", () => {
  const sessions = [
    {
      huntName: "Jaded Roots",
      huntDate: "2026-03-01",
      duration: 60,
      loot: "0",
      supplies: "0",
      balance: "6000000",
      participants: 4,
    },
    {
      huntName: "Jaded Roots",
      huntDate: "2026-03-02",
      duration: 60,
      loot: "0",
      supplies: "0",
      balance: "6000000",
      participants: 4,
    },
    {
      huntName: "Cobra Bastion",
      huntDate: "2026-03-03",
      duration: 60,
      loot: "0",
      supplies: "0",
      balance: "3000000",
      participants: 4,
    },
  ];

  const [top] = huntUsage(sessions);
  assert.equal(top.name, "Jaded Roots");
  assert.equal(top.sessions, 2);
  assert.equal(top.balancePerHour, 6_000_000);
  assert.equal(top.share, 1);
});

test("bossRanking counts kills per boss and matches drops by source", () => {
  const sessions = [
    {
      huntName: "Brachiodemon",
      huntDate: "2026-03-01",
      duration: 10,
      loot: "0",
      supplies: "0",
      balance: "0",
      participants: 5,
    },
    {
      huntName: "Brachiodemon",
      huntDate: "2026-03-02",
      duration: 10,
      loot: "0",
      supplies: "0",
      balance: "0",
      participants: 5,
    },
  ];
  const drops = [
    {
      itemName: "Soulcutter",
      itemId: 1,
      quantity: 1,
      value: 0,
      source: "Brachiodemon",
      droppedAt: "2026-03-02",
      currency: "GOLD" as const,
    },
  ];

  const [ranked] = bossRanking(sessions, drops);
  assert.equal(ranked.name, "Brachiodemon");
  assert.equal(ranked.kills, 2);
  assert.equal(ranked.drops, 1);
  assert.equal(ranked.lastKill, "2026-03-02");
});

test("uniqueDrops merges same-item drops and keeps the newest metadata", () => {
  const drops = [
    {
      itemName: "Soulcutter",
      itemId: 1,
      quantity: 1,
      value: 0,
      source: "Brachiodemon",
      droppedAt: "2026-03-01",
      currency: "GOLD" as const,
    },
    {
      itemName: "Soulcutter",
      itemId: 1,
      quantity: 2,
      value: 0,
      source: "Goshnar's Hatred",
      droppedAt: "2026-03-05",
      currency: "GOLD" as const,
    },
  ];

  const [merged] = uniqueDrops(drops);
  assert.equal(merged.count, 3);
  assert.equal(merged.source, "Goshnar's Hatred");
  assert.equal(merged.droppedAt, "2026-03-05");
});

test("mostRepeatedDrop picks the highest count and null on empty input", () => {
  assert.equal(mostRepeatedDrop([]), null);

  const drops = [
    {
      itemName: "Soulcutter",
      itemId: 1,
      quantity: 3,
      value: 0,
      source: null,
      droppedAt: "2026-03-01",
      currency: "GOLD" as const,
    },
    {
      itemName: "Soulhexer",
      itemId: 2,
      quantity: 1,
      value: 0,
      source: null,
      droppedAt: "2026-03-02",
      currency: "GOLD" as const,
    },
  ];
  assert.equal(mostRepeatedDrop(drops)?.itemName, "Soulcutter");
});

test("bossTimeline interleaves drops with round kill milestones, newest first", () => {
  const sessions = Array.from({ length: 51 }, (_, i) => ({
    huntName: "Brachiodemon",
    huntDate: `2026-01-01T${String(i % 24).padStart(2, "0")}:00:00Z`,
    duration: 10,
    loot: "0",
    supplies: "0",
    balance: "0",
    participants: 5,
  }));

  const events = bossTimeline(sessions, [], 10);
  assert.ok(events.some((event) => event.type === "milestone"));
  const milestone = events.find((event) => event.type === "milestone");
  assert.equal(milestone && "kills" in milestone && milestone.kills, 50);
});
