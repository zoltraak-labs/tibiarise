import { COHORT_WIDEN_STEPS, MIN_COHORT_SIZE } from "@tibiarise/shared";
import { rankWithWidening } from "./percentile-cohorts";

export type WeeklyMark = {
  characterId: string;
  level: number;
  group: string;
  wideGroup: string;
  value: bigint;
};

/** Input ordered by character id for stable neighbours when XP ties. */
export function weeklyRanks(marks: WeeklyMark[]) {
  return rankWithWidening(marks, COHORT_WIDEN_STEPS, MIN_COHORT_SIZE, true).map(
    (rank) => {
      const insufficient = rank.cohort < MIN_COHORT_SIZE;
      const position = insufficient ? null : rank.greater + 1;
      return {
        bandPct: rank.bandPct,
        anyVocation: rank.anyVocation,
        cohortSize: rank.cohort,
        insufficient,
        position,
        percentile:
          position && position * 2 <= rank.cohort
            ? position / rank.cohort
            : null,
        neighbours: rank.neighbours ?? [],
      };
    },
  );
}
