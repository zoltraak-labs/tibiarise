export interface CohortMark {
  /** Group of characters that can share a cohort: badge, PvP family, vocation. */
  group: string;
  level: number;
  value: number;
}

export interface CohortRank {
  cohort: number;
  greater: number;
}

/** A mark that can also be ranked against every vocation of its family. */
export interface WideCohortMark extends CohortMark {
  /** Group without the vocation: badge and PvP family only. */
  wideGroup: string;
}

export interface WidenedRank extends CohortRank {
  /** Level band of the step that was used, as a whole percent. */
  bandPct: number;
  anyVocation: boolean;
}

/**
 * For each mark, the marks in its group with a level within ±bandPct% of its
 * own level (the mark itself included), and how many of them have a greater
 * value. Sorts each group by level and slides a window over it, with a
 * Fenwick tree over the value ranks: O(n log n), never pairwise.
 */
export function rankInCohorts(marks: CohortMark[], bandPct = 10): CohortRank[] {
  const result: CohortRank[] = new Array(marks.length);
  const groups = new Map<string, number[]>();
  marks.forEach((mark, index) => {
    const list = groups.get(mark.group);
    if (list) list.push(index);
    else groups.set(mark.group, [index]);
  });

  for (const indexes of groups.values()) {
    indexes.sort((a, b) => marks[a].level - marks[b].level);
    const values = [...new Set(indexes.map((i) => marks[i].value))].sort(
      (a, b) => a - b,
    );
    const rankOf = new Map(values.map((value, rank) => [value, rank + 1]));
    const rankAt = indexes.map((i) => rankOf.get(marks[i].value) as number);
    const tree = new Int32Array(values.length + 1);
    const add = (rank: number, delta: number) => {
      for (let i = rank; i < tree.length; i += i & -i) tree[i] += delta;
    };
    const atMost = (rank: number) => {
      let sum = 0;
      for (let i = rank; i > 0; i -= i & -i) sum += tree[i];
      return sum;
    };

    // Integer forms of `level BETWEEN a.level * (1 - band) AND a.level * (1 + band)`.
    const lowFactor = 100 - bandPct;
    const highFactor = 100 + bandPct;
    let low = 0;
    let high = 0;
    indexes.forEach((index, position) => {
      const level = marks[index].level;
      while (
        high < indexes.length &&
        100 * marks[indexes[high]].level <= highFactor * level
      ) {
        add(rankAt[high], 1);
        high++;
      }
      while (100 * marks[indexes[low]].level < lowFactor * level) {
        add(rankAt[low], -1);
        low++;
      }
      const cohort = high - low;
      result[index] = { cohort, greater: cohort - atMost(rankAt[position]) };
    });
  }
  return result;
}

/**
 * Ranks each mark in the narrowest cohort that has at least `minSize`
 * characters, trying `steps` in order. A mark that no step satisfies keeps the
 * result of the last step, which is below the minimum, so the caller locks it.
 */
export function rankWithWidening(
  marks: WideCohortMark[],
  steps: readonly { bandPct: number; anyVocation: boolean }[],
  minSize: number,
): WidenedRank[] {
  const result: (WidenedRank | undefined)[] = new Array(marks.length);
  let pending = marks.map((_, index) => index);
  let last: WidenedRank[] = [];
  for (const [position, step] of steps.entries()) {
    const view = step.anyVocation
      ? marks.map((mark) => ({ ...mark, group: mark.wideGroup }))
      : marks;
    const ranks = rankInCohorts(view, step.bandPct);
    last = ranks.map((rank) => ({ ...rank, ...step }));
    const stillPending: number[] = [];
    for (const index of pending) {
      if (ranks[index].cohort >= minSize || position === steps.length - 1) {
        result[index] = last[index];
      } else {
        stillPending.push(index);
      }
    }
    pending = stillPending;
    if (pending.length === 0) break;
  }
  return result as WidenedRank[];
}
