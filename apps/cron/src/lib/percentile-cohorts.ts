export interface CohortMark {
  /** Group of characters that can share a cohort: badge, PvP family, vocation. */
  group: string;
  level: number;
  value: number | bigint;
}

export interface CohortNeighbour {
  index: number;
  slot: number;
  position: number;
}

export interface CohortRank {
  neighbours?: CohortNeighbour[];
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
export function rankInCohorts(
  marks: CohortMark[],
  bandPct = 10,
  neighbourMinimum?: number,
  completed?: (WidenedRank | undefined)[],
): CohortRank[] {
  const result: CohortRank[] = new Array(marks.length);
  const groups = new Map<string, number[]>();
  marks.forEach((mark, index) => {
    const list = groups.get(mark.group);
    if (list) list.push(index);
    else groups.set(mark.group, [index]);
  });

  for (const indexes of groups.values()) {
    // One leaf per character. Input order (character id for weekly XP)
    // breaks ties for adjacency only. Ranks count strictly better values.
    const order = [...indexes].sort((a, b) => {
      const left = marks[a].value,
        right = marks[b].value;
      return left === right ? a - b : left > right ? -1 : 1;
    });
    const beforeTie = new Int32Array(order.length + 1);
    const leaf = new Map<number, number>();
    order.forEach((index, i) => {
      leaf.set(index, i + 1);
      beforeTie[i + 1] =
        i && marks[order[i - 1]].value === marks[index].value
          ? beforeTie[i]
          : i;
    });
    indexes.sort((a, b) => marks[a].level - marks[b].level);
    const rankAt = indexes.map((i) => leaf.get(i) as number);
    const tree = new Int32Array(order.length + 1);
    const add = (rank: number, delta: number) => {
      for (let i = rank; i < tree.length; i += i & -i) tree[i] += delta;
    };
    const atMost = (rank: number) => {
      let sum = 0;
      for (let i = rank; i > 0; i -= i & -i) sum += tree[i];
      return sum;
    };

    // Find the kth active leaf by descending the Fenwick tree.
    const select = (k: number) => {
      let index = 0;
      for (
        let step = 2 ** Math.floor(Math.log2(order.length));
        step > 0;
        step >>= 1
      ) {
        const next = index + step;
        if (next < tree.length && tree[next] < k) {
          index = next;
          k -= tree[next];
        }
      }
      return index + 1;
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
      if (completed?.[index]) return;
      const cohort = high - low;
      const rank = rankAt[position];
      const row: CohortRank = { cohort, greater: atMost(beforeTie[rank]) };
      if (neighbourMinimum && cohort >= neighbourMinimum) {
        row.neighbours = [];
        const self = atMost(rank);
        for (const slot of [-2, -1, 1, 2]) {
          if (self + slot < 1 || self + slot > cohort) continue;
          const other = select(self + slot);
          row.neighbours.push({
            index: order[other - 1],
            slot,
            position: 1 + atMost(beforeTie[other]),
          });
        }
      }
      result[index] = row;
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
  includeNeighbours = false,
): WidenedRank[] {
  const result: (WidenedRank | undefined)[] = new Array(marks.length);
  let pending = marks.map((_, index) => index);

  for (const [position, step] of steps.entries()) {
    const view = step.anyVocation
      ? marks.map((mark) => ({ ...mark, group: mark.wideGroup }))
      : marks;
    const ranks = rankInCohorts(
      view,
      step.bandPct,
      includeNeighbours ? minSize : undefined,
      result,
    );

    const stillPending: number[] = [];
    for (const index of pending) {
      if (ranks[index].cohort >= minSize || position === steps.length - 1) {
        result[index] = { ...ranks[index], ...step };
      } else {
        stillPending.push(index);
      }
    }
    pending = stillPending;
    if (pending.length === 0) break;
  }
  return result as WidenedRank[];
}
