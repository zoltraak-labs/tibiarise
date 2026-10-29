import { prisma } from "@tibiarise/database";
import {
  addDays,
  closedSnapshotDateKey,
  STREAK_MAX_SPAN_DAYS,
} from "@tibiarise/shared";

/**
 * Characters that left the highscores are never planned again, so their
 * stored streak would stay frozen. A streak is alive only while a positive
 * snapshot exists within the tolerated gap of the newest closed cycle.
 */
export async function clearBrokenStreaks(now: Date): Promise<number> {
  const oldestAliveKey = addDays(
    closedSnapshotDateKey(now),
    -(STREAK_MAX_SPAN_DAYS - 1),
  );
  return prisma.$executeRaw`
    UPDATE "Character" AS c SET streak = 0
    WHERE c.streak > 0
      AND NOT EXISTS (
        SELECT 1 FROM "DailyExperience" de
        WHERE de."characterId" = c.id
          AND de."dateKey" >= ${oldestAliveKey}
          AND de."xpGained" > 0
      )
  `;
}
