import { levelExperience } from "../../utils/level-formulae";
import {
  type BadgeId,
  COLLECTION_TIERS,
  nextTierOf,
  type RankedTier,
  tierForValue,
} from "../achievements";
import { lastServerSaveDay, nextServerSave } from "../server-save";
import {
  huntingHabits,
  type NextStepDay,
  type NextStepHunt,
  weekChallenge,
} from "./history";

export type { NextStepDay, NextStepHunt } from "./history";
export { huntingHabits, weekChallenge } from "./history";

export interface NextAchievement {
  badgeId: BadgeId;
  tier: RankedTier;
  current: number;
  threshold: number;
  /** Null for progress that cannot be translated into hunting XP. */
  xpMissing: number | null;
  estimated?: boolean;
}

export interface NextStepInput {
  now: Date;
  level: number;
  /** Total XP, not progress within the level. */
  xp: number;
  estimated: boolean;
  dailyXp: readonly NextStepDay[];
  hunts: readonly NextStepHunt[];
  /** Current displayStreak from character-progression. A 30-day slice
   * cannot reconstruct an older streak or resolve a provisional gap. */
  streak: number;
  nextAchievement?: NextAchievement | null;
  goal?: { targetLevel: number } | { targetXp: number } | null;
}

type Candidate =
  | { kind: "next-level"; targetLevel: number }
  | { kind: "best-week"; weekStart: string; weeklyXp: number; recordXp: number }
  | { kind: "goal"; targetXp: number; targetLevel: number | null }
  | {
      kind: "achievement";
      badgeId: BadgeId;
      tier: RankedTier;
      current: number;
      threshold: number;
    }
  | { kind: "streak"; days: number; milestone: number; tier: RankedTier };

export type NextStep = Candidate & {
  xpMissing: number | null;
  /** Whole hunting minutes, rounded up. Never a calendar forecast. */
  minutesMissing: number | null;
  estimated: boolean;
};

const levelXp = (level: number) => Math.round(levelExperience(level));

/** All candidates, ready for local cycling. A single pace makes XP order
 * identical to unrounded time order. Without three hunts keep XP order,
 * with no record boost. Stable ties: level, week, goal, achievement.
 * Progress-only cards come last, achievement before streak. */
export function rankNextSteps(input: NextStepInput): NextStep[] {
  const { now, level, xp, estimated, streak, goal, nextAchievement } = input;
  const today = lastServerSaveDay(now);
  const habits = huntingHabits(input.hunts, today);
  const steps: NextStep[] = [];
  function add(
    candidate: Candidate,
    xpMissing: number | null,
    approximate = false,
  ) {
    if (xpMissing !== null && (!Number.isFinite(xpMissing) || xpMissing <= 0))
      return;
    const minutesMissing =
      habits && xpMissing !== null
        ? Math.ceil(xpMissing / habits.xpPerMinute)
        : null;
    steps.push({
      ...candidate,
      xpMissing,
      minutesMissing,
      estimated: approximate,
    });
  }

  const targetLevel = level + 1;
  add(
    { kind: "next-level", targetLevel },
    levelXp(targetLevel) - xp,
    estimated,
  );
  const week = weekChallenge(input.dailyXp, today);
  if (week) {
    const { xpMissing, estimated: approximate, ...details } = week;
    add({ kind: "best-week", ...details }, xpMissing, approximate);
  }
  if (goal) {
    const targetXp =
      "targetXp" in goal ? goal.targetXp : levelXp(goal.targetLevel);
    add(
      {
        kind: "goal",
        targetXp,
        targetLevel: "targetLevel" in goal ? goal.targetLevel : null,
      },
      targetXp - xp,
      estimated,
    );
  }
  if (nextAchievement && nextAchievement.badgeId !== "sem_intervalo") {
    const { xpMissing, estimated: approximate, ...details } = nextAchievement;
    add({ kind: "achievement", ...details }, xpMissing, approximate);
  }
  const limits = COLLECTION_TIERS.sem_intervalo;
  const tier = nextTierOf(tierForValue(streak, limits));
  if (streak > 0 && tier)
    add({ kind: "streak", days: streak, milestone: limits[tier], tier }, null);

  const available = habits
    ? Math.min(
        habits.dailyMinutes,
        (nextServerSave(now).getTime() - now.getTime()) / 60000,
      )
    : 0;
  const boost =
    week && habits && week.xpMissing / habits.xpPerMinute <= available;
  const priority = (s: NextStep) =>
    boost && s.kind === "best-week" ? 0 : (s.xpMissing ?? Infinity);
  return steps.sort((a, b) => priority(a) - priority(b));
}
