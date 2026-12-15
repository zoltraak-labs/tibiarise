/**
 * A rename can leave two Character rows for one person: the old name keeps the
 * history, the new one keeps getting snapshots (the cron merge fixes that, but
 * it runs later). The story reads both so the year is not split in two.
 */

export interface LineageRow {
  id: string;
  name: string;
  userId: string | null;
  formerNames: string[];
}

/** Snapshots two different people can share by chance before we call it a clash. */
const MAX_SHARED_DAYS = 2;

const lower = (value: string) => value.trim().toLowerCase();

/**
 * The row to present: the newest name, i.e. the one whose former names list
 * another row of the group. Falls back to the row the viewer searched.
 */
export function pickCanonicalId(rows: LineageRow[], searchedId: string) {
  let best = searchedId;
  let bestScore = 0;
  for (const row of rows) {
    const others = new Set(
      rows.filter((other) => other.id !== row.id).map((o) => lower(o.name)),
    );
    const score = row.formerNames.filter((name) =>
      others.has(lower(name)),
    ).length;
    if (score > bestScore) {
      best = row.id;
      bestScore = score;
    }
  }
  return best;
}

interface SnapshotLike {
  characterId: string;
  dateKey: string | null;
  date: string;
}

const snapshotKey = (snapshot: SnapshotLike) =>
  snapshot.dateKey ?? snapshot.date.slice(0, 10);

/**
 * Joins the series of the rows into one. A name can be taken by someone else
 * after a rename, so a row that shares more than a couple of server saves with
 * what is already joined is a different character and is dropped whole.
 */
export function consolidateSnapshots<T extends SnapshotLike>(
  canonicalId: string,
  snapshots: T[],
): { keptIds: string[]; snapshots: T[] } {
  const byRow = new Map<string, T[]>();
  for (const snapshot of snapshots) {
    const list = byRow.get(snapshot.characterId) ?? [];
    list.push(snapshot);
    byRow.set(snapshot.characterId, list);
  }

  const order = [...byRow.keys()].sort((a, b) => {
    if (a === canonicalId) return -1;
    if (b === canonicalId) return 1;
    return (byRow.get(b)?.length ?? 0) - (byRow.get(a)?.length ?? 0);
  });

  const seen = new Set<string>();
  const keptIds = new Set<string>([canonicalId]);
  const merged: T[] = [];
  for (const id of order) {
    const rows = byRow.get(id) ?? [];
    const shared = rows.filter((row) => seen.has(snapshotKey(row))).length;
    if (id !== canonicalId && shared > MAX_SHARED_DAYS) continue;
    keptIds.add(id);
    for (const row of rows) {
      const key = snapshotKey(row);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(row);
    }
  }
  merged.sort((a, b) => a.date.localeCompare(b.date));
  return { keptIds: [...keptIds], snapshots: merged };
}
