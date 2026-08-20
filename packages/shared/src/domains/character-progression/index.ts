export interface ExperienceSnapshot {
  value: bigint;
  date: string;
}

export interface ProgressionDay {
  experience: number;
  totalExperience: number;
  date: string;
  level: number;
}

const STREAK_MAX_GAP_DAYS = 2.2;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export function xpGain(current: bigint, previous?: bigint): bigint {
  return previous === undefined ? BigInt(0) : current - previous;
}

export function progressionStreak(snapshots: ExperienceSnapshot[]): number {
  if (snapshots.length < 2) return 0;

  const newestFirst = [...snapshots].sort(
    (left, right) => Date.parse(right.date) - Date.parse(left.date),
  );

  let streak = 0;
  for (let index = 0; index < newestFirst.length - 1; index++) {
    const current = newestFirst[index];
    const previous = newestFirst[index + 1];
    const gain = xpGain(current.value, previous.value);
    const gapDays =
      (Date.parse(current.date) - Date.parse(previous.date)) /
      MILLISECONDS_PER_DAY;

    if (gain > BigInt(0) && gapDays <= STREAK_MAX_GAP_DAYS) {
      streak++;
      continue;
    }

    // Today's unchanged value may still increase later. Older non-positive
    // observations definitively end the consecutive progression run.
    if (index === 0 && gain === BigInt(0)) continue;
    break;
  }

  return streak;
}

export function nextProgressionStreak(input: {
  currentStreak: number;
  currentValue: bigint;
  previous?: ExperienceSnapshot;
  observedAt: string;
}): number {
  if (!input.previous) return 0;

  const gain = xpGain(input.currentValue, input.previous.value);
  const gapDays =
    (Date.parse(input.observedAt) - Date.parse(input.previous.date)) /
    MILLISECONDS_PER_DAY;

  if (gain <= BigInt(0)) return 0;
  return gapDays <= STREAK_MAX_GAP_DAYS ? input.currentStreak + 1 : 1;
}

export function progressionDays(
  snapshotsOldestFirst: Array<ExperienceSnapshot & { level: number }>,
): ProgressionDay[] {
  return snapshotsOldestFirst
    .slice(1)
    .map((snapshot, index) => ({
      experience: Number(
        xpGain(snapshot.value, snapshotsOldestFirst[index].value),
      ),
      totalExperience: Number(snapshot.value),
      date: snapshot.date,
      level: snapshot.level,
    }))
    .reverse();
}

export * from "./metrics";
