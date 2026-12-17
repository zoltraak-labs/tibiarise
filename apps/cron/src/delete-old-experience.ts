import { prisma } from "@tibiarise/database";
import "dotenv/config";

// Configuration
// A year plus a margin: Retrospectibia reads the whole calendar year, and
// a 365-day window would start cutting January in the first days of January.
const DAYS_TO_KEEP = 400;
const BATCH_SIZE = 5000; // Delete in batches so a backlog does not hold a long lock

export async function deleteOldExperience(): Promise<{
  success: boolean;
  message: string;
  recordsDeleted: number;
  executionTime: number;
}> {
  console.log("Starting deleteOldExperience job");
  const startTime = Date.now();

  try {
    // Calculate cutoff date
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - DAYS_TO_KEEP);
    const cutoffDateStr = cutoffDate.toISOString();

    console.log(
      `Deleting daily experience records older than ${cutoffDateStr} (${DAYS_TO_KEEP} days ago)`,
    );

    // Count records to delete
    const recordsToDelete = await prisma.dailyExperience.count({
      where: {
        date: {
          lt: cutoffDateStr,
        },
      },
    });

    console.log(`Found ${recordsToDelete} old records to delete`);

    if (recordsToDelete === 0) {
      const executionTime = (Date.now() - startTime) / 1000;
      return {
        success: true,
        message: "No old records to delete",
        recordsDeleted: 0,
        executionTime,
      };
    }

    // Delete in batches
    let totalDeleted = 0;
    let batchCount = 0;

    while (true) {
      // Prisma's deleteMany has no LIMIT: delete by id through a subquery.
      const count = await prisma.$executeRaw`
        DELETE FROM "DailyExperience"
        WHERE id IN (
          SELECT id FROM "DailyExperience"
          WHERE date < ${cutoffDateStr}
          LIMIT ${BATCH_SIZE}
        )
      `;

      totalDeleted += count;
      batchCount++;

      console.log(
        `Batch ${batchCount}: Deleted ${count} records (Total: ${totalDeleted})`,
      );

      // A short batch means nothing is left
      if (count < BATCH_SIZE) {
        break;
      }
    }

    const executionTime = (Date.now() - startTime) / 1000;
    const message = `Successfully deleted ${totalDeleted} old daily experience records in ${executionTime.toFixed(2)}s`;

    console.log(message);

    return {
      success: true,
      message,
      recordsDeleted: totalDeleted,
      executionTime,
    };
  } catch (error) {
    const executionTime = (Date.now() - startTime) / 1000;
    const errorMessage = error instanceof Error ? error.message : String(error);

    console.error("Delete old experience job failed:", errorMessage);

    return {
      success: false,
      message: `Failed to delete old records: ${errorMessage}`,
      recordsDeleted: 0,
      executionTime,
    };
  }
}

// Run standalone
if (require.main === module) {
  deleteOldExperience()
    .then((result) => {
      console.log("Job completed:", result);
      process.exit(result.success ? 0 : 1);
    })
    .catch((error) => {
      console.error("Job failed:", error);
      process.exit(1);
    })
    .finally(() => {
      prisma.$disconnect();
    });
}
