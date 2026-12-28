import { COHORT_WIDEN_STEPS, MIN_COHORT_SIZE } from "@tibiarise/shared";

export type WeeklyMark = {
  characterId: string;
  level: number;
  vocation: string;
  family: string;
  weeklyXp: bigint;
  eligible: boolean;
};

const BARS = 24;

function histogram(cohort: WeeklyMark[], target: WeeklyMark) {
  // Equal-width bins from P5 to P95, folding outliers into the end bars.
  // If the middle 90% is flat, keep that value in the centre.
  const tail = Math.floor(cohort.length * 0.05);
  const high = cohort[tail].weeklyXp;
  const low = cohort[cohort.length - 1 - tail].weeklyXp;
  const bar = (xp: bigint) => {
    if (xp < low) return 0;
    if (xp > high) return BARS - 1;
    if (high === low) return BARS / 2;
    return Math.min(
      BARS - 1,
      Number(((xp - low) * BigInt(BARS)) / (high - low)),
    );
  };
  const distribution = Array<number>(BARS).fill(0);
  for (const mark of cohort) distribution[bar(mark.weeklyXp)]++;
  return { distribution, characterBar: bar(target.weeklyXp) };
}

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
    ...histogram(cohort, target),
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
