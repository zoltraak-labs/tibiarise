import { prisma } from "@tibiarise/database";
import { countNewDays } from "./achievements";
import { cleanupBossRooms } from "./cleanup-boss-rooms";
import { cleanupVerifications } from "./cleanup-verifications";
import { deleteOldExperience } from "./delete-old-experience";

/** Rate limit windows are at most a few minutes; a day is a safe margin. */
async function cleanupRateLimitBuckets(): Promise<{
  success: boolean;
  message: string;
  recordsDeleted: number;
}> {
  try {
    const result = await prisma.rateLimitBucket.deleteMany({
      where: { windowStart: { lt: new Date(Date.now() - 24 * 3_600_000) } },
    });
    return {
      success: true,
      message: `Deleted ${result.count} expired rate limit buckets`,
      recordsDeleted: result.count,
    };
  } catch (error) {
    return {
      success: false,
      message: `Failed to delete rate limit buckets: ${error instanceof Error ? error.message : String(error)}`,
      recordsDeleted: 0,
    };
  }
}

/**
 * Every housekeeping task in one scheduled command. Each step runs even if
 * an earlier one failed, and the command fails if any step did.
 */
export async function cleanup(): Promise<{
  success: boolean;
  message: string;
  steps: Record<string, { success: boolean; message: string }>;
}> {
  // Old days are only deleted once the achievement counters have seen them.
  const counters = await countNewDays().then(
    (processed) => ({
      success: true,
      message: `Counted ${processed} characters`,
    }),
    (error) => ({
      success: false,
      message: `Achievement counters failed: ${error instanceof Error ? error.message : String(error)}`,
    }),
  );
  const steps = {
    achievementCounters: counters,
    experience: counters.success
      ? await deleteOldExperience()
      : {
          success: false,
          message: "Skipped: achievement counters are not up to date",
        },
    bossRooms: await cleanupBossRooms(),
    verifications: await cleanupVerifications(),
    rateLimits: await cleanupRateLimitBuckets(),
  };
  const success = Object.values(steps).every((step) => step.success);
  return {
    success,
    message: Object.entries(steps)
      .map(([name, step]) => `${name}: ${step.message}`)
      .join(" | "),
    steps,
  };
}
