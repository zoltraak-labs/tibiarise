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

/**
 * For each mark, the marks in its group with a level within ±10% of its own
 * level (the mark itself included), and how many of them have a greater
 * value. Sorts each group by level and slides a window over it, with a
 * Fenwick tree over the value ranks: O(n log n), never pairwise.
 */
export function rankInCohorts(marks: CohortMark[]): CohortRank[] {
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
    const tree = new Int32Array(values.length + 1);
    const add = (rank: number, delta: number) => {
      for (let i = rank; i < tree.length; i += i & -i) tree[i] += delta;
    };
    const atMost = (rank: number) => {
      let sum = 0;
      for (let i = rank; i > 0; i -= i & -i) sum += tree[i];
      return sum;
    };

    // Integer forms of `level BETWEEN a.level * 0.9 AND a.level * 1.1`.
    let low = 0;
    let high = 0;
    for (const index of indexes) {
      const level = marks[index].level;
      while (
        high < indexes.length &&
        10 * marks[indexes[high]].level <= 11 * level
      ) {
        add(rankOf.get(marks[indexes[high]].value) as number, 1);
        high++;
      }
      while (10 * marks[indexes[low]].level < 9 * level) {
        add(rankOf.get(marks[indexes[low]].value) as number, -1);
        low++;
      }
      const cohort = high - low;
      result[index] = {
        cohort,
        greater: cohort - atMost(rankOf.get(marks[index].value) as number),
      };
    }
  }
  return result;
}
