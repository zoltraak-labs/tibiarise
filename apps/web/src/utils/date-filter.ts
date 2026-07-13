import { subDays, subMonths, subWeeks } from "date-fns";

export function getDateFilterRange(
  period?: string | null,
): { gte?: Date; lte?: Date } | undefined {
  if (!period) return undefined;

  // Check if period matches YYYY-MM
  const monthMatch = period.match(/^(\d{4})-(\d{2})$/);
  if (monthMatch) {
    const year = parseInt(monthMatch[1], 10);
    const month = parseInt(monthMatch[2], 10) - 1; // 0-indexed month
    const startDate = new Date(year, month, 1);
    const endDate = new Date(year, month + 1, 0, 23, 59, 59, 999);
    return { gte: startDate, lte: endDate };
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
