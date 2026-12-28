import assert from "node:assert/strict";
import test from "node:test";
import { displayStreak } from "../character-progression";
import { addDays, lastServerSaveDay } from "../server-save";
import { type NextStepInput, rankNextSteps } from "./index";

const level863 = 10_638_028_200;
const hunts = (day: string, minutes = 60) =>
  [-3, -2, -1].map((i) => ({
    day: addDays(day, i),
    minutes,
    xp: minutes * 10,
  }));
const base: NextStepInput = {
  now: new Date("2026-12-28T08:00:00Z"), // Sunday of play, one hour left
  level: 862,
  xp: level863 - 101,
  estimated: false,
  hunts: hunts("2026-12-27"),
  dailyXp: [],
  streak: 0,
};
const weekly = (sunday: string) => [
  ...Array.from({ length: 7 }, (_, i) => ({
    day: addDays(sunday, i - 7),
    xp: 100,
  })),
  { day: sunday, xp: 101 },
];
const dailyXp = weekly("2026-12-27");
const achievement = {
  badgeId: "predador",
  tier: "veterano",
  current: 100,
  threshold: 150,
  xpMissing: 50,
} as const;

test("the next level is 863, with whole hunting minutes rounded up", () => {
  assert.deepEqual(rankNextSteps(base), [
    {
      kind: "next-level",
      targetLevel: 863,
      xpMissing: 101,
      minutesMissing: 11,
      estimated: false,
    },
  ]);
});
test("a personal XP goal can win, completed goals disappear", () => {
  const [goal] = rankNextSteps({ ...base, goal: { targetXp: base.xp + 20 } });
  assert.equal(goal.kind, "goal");
  assert.equal(goal.minutesMissing, 2);
  assert.deepEqual(
    rankNextSteps({ ...base, goal: { targetLevel: 862 } }),
    rankNextSteps(base),
  );
});
test("an XP achievement can win and a non-XP tier stays after all XP candidates", () => {
  const [winner] = rankNextSteps({ ...base, nextAchievement: achievement });
  assert.equal(winner.kind, "achievement");
  assert.equal(winner.minutesMissing, 5);
  const steps = rankNextSteps({
    ...base,
    streak: 14,
    nextAchievement: { ...achievement, badgeId: "presenca", xpMissing: null },
  });
  assert.deepEqual(
    steps.map((s) => s.kind),
    ["next-level", "achievement", "streak"],
  );
  assert.equal(steps[1].minutesMissing, null);
});
test("a provisional loss keeps the prior streak as progress to the next milestone", () => {
  const streak = displayStreak({
    snapshotStreak: 0,
    priorStreak: 14,
    gain: -100n,
    spanDays: 1,
    provisional: true,
  });
  const steps = rankNextSteps({
    ...base,
    streak,
    nextAchievement: { ...achievement, badgeId: "sem_intervalo" },
  });
  assert.equal(steps.length, 2);
  assert.deepEqual(steps[1], {
    kind: "streak",
    days: 14,
    milestone: 30,
    tier: "cacador",
    xpMissing: null,
    minutesMissing: null,
    estimated: false,
  });
  assert.equal(rankNextSteps({ ...base, streak: 365 }).length, 1);
});
test("the record wins at both inclusive limits and stays in the list if either fails", () => {
  const input = { ...base, dailyXp };
  const [week] = rankNextSteps(input);
  assert.equal(week.kind, "best-week");
  assert.equal(week.xpMissing, 600);
  assert.equal(week.minutesMissing, 60);
  for (const alternative of [
    { now: new Date(+base.now + 1) },
    { hunts: hunts("2026-12-27", 59) },
  ]) {
    assert.deepEqual(
      rankNextSteps({ ...input, ...alternative }).map((s) => s.kind),
      ["next-level", "best-week"],
    );
  }
});
test("without three hunts use XP order and stable ties, keeping the full list for cycling", () => {
  const steps = rankNextSteps({
    ...base,
    hunts: base.hunts.slice(0, 2),
    dailyXp,
    streak: 14,
    goal: { targetXp: level863 },
    nextAchievement: { ...achievement, xpMissing: 101 },
  });
  assert.deepEqual(
    steps.map((s) => s.kind),
    ["next-level", "goal", "achievement", "best-week", "streak"],
  );
  assert.ok(steps.every((s) => s.minutesMissing === null));
});
test("estimated labels follow the data each card depends on", () => {
  const steps = rankNextSteps({
    ...base,
    estimated: true,
    dailyXp,
    goal: { targetLevel: 900 },
    streak: 14,
    nextAchievement: achievement,
  });
  assert.deepEqual(
    steps.filter((s) => s.estimated).map((s) => s.kind),
    ["next-level", "goal"],
  );
  const [week] = rankNextSteps({
    ...base,
    dailyXp: dailyXp.map((d) => ({ ...d, estimated: d.day === "2026-12-27" })),
  });
  assert.equal(week.estimated, true);
});
test("the open Sunday starts exactly at Berlin save on both DST changes", () => {
  for (const iso of ["2026-03-29T08:00:00Z", "2026-10-25T09:00:00Z"]) {
    const now = new Date(iso);
    const sunday = lastServerSaveDay(now);
    const input = {
      ...base,
      now,
      hunts: hunts(sunday),
      dailyXp: weekly(sunday),
    };
    assert.equal(
      rankNextSteps({ ...input, now: new Date(+now - 1) }).length,
      1,
    );
    const [week] = rankNextSteps(input);
    assert.equal(week.kind, "best-week");
    assert.equal(week.weekStart, sunday);
  }
});
