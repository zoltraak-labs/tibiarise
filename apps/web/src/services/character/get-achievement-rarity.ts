import { BADGE_ORDER, type BadgeId } from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";

export type AchievementRarity = {
  /** Share (0..1) of characters at or above each tier of each achievement. */
  badges: Partial<Record<BadgeId, Record<string, number>>>;
  /** Share (0..1) of characters at or above each frame tier. */
  frames: Record<string, number>;
};

/** Read from the table the cron rebuilds after every server save. */
async function fetchRarity(): Promise<AchievementRarity> {
  const rows = await prisma.achievementRarity.findMany();
  const badges: AchievementRarity["badges"] = {};
  const frames: AchievementRarity["frames"] = {};
  for (const row of rows) {
    if (row.kind === "frame") {
      frames[row.tier] = row.percent;
    } else if ((BADGE_ORDER as readonly string[]).includes(row.key)) {
      const id = row.key as BadgeId;
      badges[id] = { ...badges[id], [row.tier]: row.percent };
    }
  }
  return { badges, frames };
}

export const getAchievementRarity = unstable_cache(
  fetchRarity,
  ["achievement-rarity"],
  { revalidate: 3600 },
);
