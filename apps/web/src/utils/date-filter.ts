import { serverSaveAt as serverSaveOn } from "@tibiarise/shared";
import { subDays, subMonths, subWeeks } from "date-fns";

/**
 * The instant of the Tibia server save (10:00 Europe/Berlin) on a calendar
 * day. `monthIndex` may overflow (12 is January of the next year).
 */
export function serverSaveAt(
  year: number,
  monthIndex: number,
  day: number,
): Date {
  const calendarDay = new Date(Date.UTC(year, monthIndex, day))
    .toISOString()
    .slice(0, 10);
  return serverSaveOn(calendarDay);
}

/**
 * Prisma date bounds for a dashboard period.
 *
 * A month (`YYYY-MM`) is a Tibia month: from the server save on its 1st to
 * the server save on the 1st of the next month, the same day boundary the
 * game uses, so the bounds do not depend on the server's or viewer's zone.
 * `week`, `month` and `year` are rolling windows ending now, which have no
 * zone to depend on.
 */
export function getDateFilterRange(
  period?: string | null,
): { gte?: Date; lt?: Date } | undefined {
  if (!period) return undefined;

  const monthMatch = period.match(/^(\d{4})-(\d{2})$/);
  if (monthMatch) {
    const year = parseInt(monthMatch[1], 10);
    const month = parseInt(monthMatch[2], 10) - 1; // 0-indexed month
    if (month < 0 || month > 11) return undefined;
    return {
      gte: serverSaveAt(year, month, 1),
      lt: serverSaveAt(year, month + 1, 1),
    };
  }

  const now = new Date();
  switch (period) {
    case "week":
      return { gte: subWeeks(now, 1) };
    case "month":
      return { gte: subMonths(now, 1) };
    case "year":
      return { gte: subDays(now, 365) };
    default:
      return undefined;
  }
}
