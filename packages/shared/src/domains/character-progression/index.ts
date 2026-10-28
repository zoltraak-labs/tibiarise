import {
  daysBetween,
  isProvisionalSnapshot,
  playedDay,
  snapshotKeyOf,
} from "../server-save";

export interface ExperienceSnapshot {
  value: bigint;
  date: string;
  /** Server-save key (see domains/server-save). Legacy rows may lack it. */
  dateKey?: string | null;
}

export interface ProgressionDay {
  experience: number;
  totalExperience: number;
  /** Observation timestamp of the snapshot. */
  date: string;
  /** Server-save key of the snapshot. */
  dateKey: string;
  /** The day players hunted, YYYY-MM-DD. Display this, not `date`. */
  day: string;
  /** Server-save cycles the gain covers. Above 1 means missing snapshots. */
  spanDays: number;
  /** The cycle is still open, so the gain can still grow. */
  provisional: boolean;
  level: number;
}

/**
 * A streak survives one missing snapshot (a failed fetch, a day outside the
 * top 1000), as long as the experience still went up across the gap.
 */
export const STREAK_MAX_SPAN_DAYS = 2;

export function xpGain(current: bigint, previous?: bigint): bigint {
  return previous === undefined ? BigInt(0) : current - previous;
}

/**
 * Streak stored on a snapshot: consecutive server-save cycles with a positive
 * gain, ending at this snapshot, as if its cycle closed now.
 */
export function snapshotStreak(input: {
  priorStreak?: number | null;
  hasPrior: boolean;
  gain: bigint;
  spanDays: number;
}): number {
  if (input.gain <= BigInt(0)) return 0;
  if (!input.hasPrior || input.spanDays > STREAK_MAX_SPAN_DAYS) return 1;
  return (input.priorStreak ?? 0) + 1;
}

/**
 * Streak to show for a character. While a cycle is still open a zero or
 * negative gain is not final (the player may still hunt, or the highscores
 * may not have refreshed yet), so the streak that ended at the previous
 * snapshot still stands. Once the cycle closes, the stored value is final.
 */
export function displayStreak(input: {
  snapshotStreak: number;
  priorStreak?: number | null;
  gain: bigint;
  spanDays: number;
  provisional: boolean;
}): number {
  if (input.gain > BigInt(0) || !input.provisional) return input.snapshotStreak;
  if (input.spanDays > STREAK_MAX_SPAN_DAYS) return 0;
  return input.priorStreak ?? 0;
}

/**
 * Recomputes the stored streak of the newest snapshot from history, with the
 * same rule `snapshotStreak` applies one cycle at a time. Used to repair rows
 * written before streaks were stored per snapshot.
 */
export function streakFromHistory(snapshots: ExperienceSnapshot[]): number {
  const oldestFirst = [...snapshots].sort((left, right) =>
    snapshotKeyOf(left).localeCompare(snapshotKeyOf(right)),
  );
  let streak = 0;
  for (let index = 1; index < oldestFirst.length; index++) {
    const previous = oldestFirst[index - 1];
    const current = oldestFirst[index];
    streak = snapshotStreak({
      priorStreak: streak,
      hasPrior: true,
      gain: xpGain(current.value, previous.value),
      spanDays: daysBetween(snapshotKeyOf(previous), snapshotKeyOf(current)),
    });
  }
  return streak;
}

/**
 * Newest-first table of gains between consecutive snapshots. The oldest
 * snapshot is only a baseline and produces no row.
 */
export function progressionDays(
  snapshotsOldestFirst: Array<ExperienceSnapshot & { level: number }>,
  now: Date = new Date(),
): ProgressionDay[] {
  return snapshotsOldestFirst
    .slice(1)
    .map((snapshot, index) => {
      const previous = snapshotsOldestFirst[index];
      const dateKey = snapshotKeyOf(snapshot);
      return {
        experience: Number(xpGain(snapshot.value, previous.value)),
        totalExperience: Number(snapshot.value),
        date: snapshot.date,
        dateKey,
        day: playedDay(dateKey),
        spanDays: Math.max(1, daysBetween(snapshotKeyOf(previous), dateKey)),
        provisional: isProvisionalSnapshot(dateKey, now),
        level: snapshot.level,
      };
    })
    .reverse();
}

// ─── History recompute ───────────────────────────────────────────────────────

export type HistoryRow = {
  id: string;
  characterId: string;
  dateKey: string;
  value: bigint;
  xpGained: bigint;
  spanDays: number;
  streak: number | null;
};

export type RowFix = {
  id: string;
  xpGained: bigint;
  spanDays: number;
  streak: number;
};

/**
 * Recomputes xpGained, spanDays and streak along a character's history with
 * the rules `planSnapshot` applies one cycle at a time, and the streak to
 * show for the character. When the history is `truncated` the oldest row is
 * only a baseline: its own gain depends on rows that were not loaded.
 */
export function planHistoryFixes(
  rowsOldestFirst: HistoryRow[],
  now: Date,
  options: { truncated?: boolean } = {},
): { fixes: RowFix[]; characterStreak: number } {
  const fixes: RowFix[] = [];
  let previous: HistoryRow | undefined;
  let previousStreak = 0;
  let latest: { gain: bigint; spanDays: number; streak: number } | undefined;
  let streakBeforeLatest = 0;
  let rows = rowsOldestFirst;

  if (options.truncated && rows.length > 0) {
    previous = rows[0];
    previousStreak = rows[0].streak ?? 0;
    rows = rows.slice(1);
  }

  for (const row of rows) {
    const gain = previous ? xpGain(row.value, previous.value) : BigInt(0);
    const spanDays = previous
      ? Math.max(1, daysBetween(previous.dateKey, row.dateKey))
      : 1;
    const streak = snapshotStreak({
      priorStreak: previousStreak,
      hasPrior: previous !== undefined,
      gain,
      spanDays,
    });

    if (
      row.xpGained !== gain ||
      row.spanDays !== spanDays ||
      row.streak !== streak
    ) {
      fixes.push({ id: row.id, xpGained: gain, spanDays, streak });
    }

    streakBeforeLatest = previousStreak;
    latest = { gain, spanDays, streak };
    previous = row;
    previousStreak = streak;
  }

  const characterStreak =
    latest && previous
      ? displayStreak({
          snapshotStreak: latest.streak,
          priorStreak: streakBeforeLatest,
          gain: latest.gain,
          spanDays: latest.spanDays,
          provisional: isProvisionalSnapshot(previous.dateKey, now),
        })
      : 0;

  return { fixes, characterStreak };
}
