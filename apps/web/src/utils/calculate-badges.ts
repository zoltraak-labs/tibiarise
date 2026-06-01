import { CharacterData } from "@/models/character-data.model";

export type BadgeId =
  | "unstoppable"
  | "consistent"
  | "speed_leveler"
  | "grinder"
  | "dedicated"
  | "top_hunter";

export type Badge = {
  id: BadgeId;
  unlocked: boolean;
  progress: number;
  threshold: number;
  current: number;
};

export function calculateBadges(data: CharacterData): Badge[] {
  const table = data.experienceTable;

  const streakCount = table.findIndex((entry) => entry.experience === 0);
  const streak = streakCount === -1 ? table.length : streakCount;

  const last7 = table.slice(0, 7);
  const levelsIn7Days =
    last7.length > 1
      ? (last7[0].level ?? 0) - (last7[last7.length - 1].level ?? 0)
      : 0;

  const daysTracked = table.length;

  const last30 = table.slice(0, 30);
  const maxXPDay = Math.max(...last30.map((e) => e.experience));
  const totalMonthXP = last30.reduce((sum, e) => sum + e.experience, 0);
  const avgDailyXP = totalMonthXP / (last30.length || 1);

  return [
    {
      id: "unstoppable",
      unlocked: streak >= 30,
      threshold: 30,
      current: streak,
      progress: Math.min(streak / 30, 1),
    },
    {
      id: "consistent",
      unlocked: streak >= 7,
      threshold: 7,
      current: streak,
      progress: Math.min(streak / 7, 1),
    },
    {
      id: "speed_leveler",
      unlocked: levelsIn7Days >= 3,
      threshold: 3,
      current: levelsIn7Days,
      progress: Math.min(levelsIn7Days / 3, 1),
    },
    {
      id: "grinder",
      unlocked: daysTracked >= 100,
      threshold: 100,
      current: daysTracked,
      progress: Math.min(daysTracked / 100, 1),
    },
    {
      id: "dedicated",
      unlocked: daysTracked >= 30,
      threshold: 30,
      current: daysTracked,
      progress: Math.min(daysTracked / 30, 1),
    },
    {
      id: "top_hunter",
      unlocked: maxXPDay > 0 && maxXPDay >= avgDailyXP * 3,
      threshold: Math.round(avgDailyXP * 3),
      current: maxXPDay,
      progress: avgDailyXP > 0 ? Math.min(maxXPDay / (avgDailyXP * 3), 1) : 0,
    },
  ];
}
