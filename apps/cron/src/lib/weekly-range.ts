import { COHORT_WIDEN_STEPS, MIN_COHORT_SIZE } from "@tibiarise/shared";

export type WeeklyMark = {
  characterId: string;
  level: number;
  vocation: string;
  family: string;
  weeklyXp: bigint;
  eligible: boolean;
};

// Input sorted by XP descending then character id. Filtering keeps that
// order, while ties share the position of the first equal value.
function compareTarget(
  family: WeeklyMark[],
  vocation: WeeklyMark[],
  target: WeeklyMark,
) {
  let step = COHORT_WIDEN_STEPS[0];
  let cohort: WeeklyMark[] = [];
  for (step of COHORT_WIDEN_STEPS) {
    const candidates = step.anyVocation ? family : vocation;
    cohort = candidates.filter(
      (m) =>
        100 * Math.abs(m.level - target.level) <= target.level * step.bandPct,
    );
    if (cohort.length >= MIN_COHORT_SIZE) break;
  }
  const insufficient = cohort.length < MIN_COHORT_SIZE;
  const index = cohort.indexOf(target);
  const positionOf = (m: WeeklyMark) =>
    1 + cohort.findIndex((other) => other.weeklyXp === m.weeklyXp);
  const position = insufficient ? null : positionOf(target);
  const neighbours = insufficient
    ? []
    : [-2, -1, 1, 2].flatMap((slot) => {
        const other = cohort[index + slot];
        return other
          ? [
              {
                slot,
                neighbourId: other.characterId,
                weeklyXp: other.weeklyXp,
                position: positionOf(other),
              },
            ]
          : [];
      });
  return {
    characterId: target.characterId,
    level: target.level,
    weeklyXp: target.weeklyXp,
    ...step,
    cohortSize: cohort.length,
    insufficient,
    position,
    percentile:
      position && position * 2 <= cohort.length
        ? position / cohort.length
        : null,
    neighbours,
  };
}

export function weeklyRanks(marks: WeeklyMark[]) {
  // Build the two candidate lists once, retaining the XP ordering.
  const groups = new Map<string, WeeklyMark[]>();
  for (const m of marks) {
    for (const key of [m.family, `${m.family}|${m.vocation}`]) {
      const list = groups.get(key);
      if (list) list.push(m);
      else groups.set(key, [m]);
    }
  }
  return marks
    .filter((m) => m.eligible)
    .map((target) =>
      compareTarget(
        groups.get(target.family) as WeeklyMark[],
        groups.get(`${target.family}|${target.vocation}`) as WeeklyMark[],
        target,
      ),
    );
}
