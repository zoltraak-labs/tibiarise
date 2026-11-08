/**
 * Hours in a Party Hunt Analyzer session line, e.g. "01:23h" → 1.383.
 * Returns 0 when the duration is missing or unreadable, so callers can
 * skip per-hour figures instead of dividing by zero.
 */
export function sessionHours(raw: string): number {
  const match = raw.match(/(\d+):(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) + Number(match[2]) / 60;
}

/** Gold per hour, rounded; 0 when the session has no usable duration. */
export function perHour(value: number, hours: number): number {
  if (!(hours > 0)) return 0;
  return Math.round(value / hours);
}

/** Fraction (0–1) of the party's damage dealt by one player. */
export function damageShare(damage: number, totalDamage: number): number {
  if (!(totalDamage > 0)) return 0;
  return damage / totalDamage;
}
