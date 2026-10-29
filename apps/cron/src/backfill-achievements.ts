import { prisma } from "@tibiarise/database";
import "dotenv/config";
import { runAchievements } from "./achievements";

/**
 * One-off, idempotent: recounts every character from the DailyExperience still
 * in the database, rebuilds all achievements and frames, and refreshes rarity.
 * Run it before the next `cleanup`, and only once per release.
 */
runAchievements({ backfill: true })
  .then((result) => {
    console.log("Backfill completed:", result);
    process.exit(result.success ? 0 : 1);
  })
  .catch((error) => {
    console.error("Backfill failed:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
