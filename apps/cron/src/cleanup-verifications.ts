import { prisma } from "@tibiarise/database";
import "dotenv/config";

/** Deletes verification codes past their expiry. They can no longer verify. */
export async function cleanupVerifications(): Promise<{
  success: boolean;
  message: string;
  recordsDeleted: number;
  executionTime: number;
}> {
  console.log("Starting cleanupVerifications job");
  const startTime = Date.now();

  try {
    const { count } = await prisma.verifyCharacter.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    const executionTime = (Date.now() - startTime) / 1000;
    const message = `Deleted ${count} expired verification codes in ${executionTime.toFixed(2)}s`;
    console.log(message);
    return { success: true, message, recordsDeleted: count, executionTime };
  } catch (error) {
    const executionTime = (Date.now() - startTime) / 1000;
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Cleanup verifications job failed:", errorMessage);
    return {
      success: false,
      message: `Failed to delete expired verifications: ${errorMessage}`,
      recordsDeleted: 0,
      executionTime,
    };
  }
}

// Run standalone
if (require.main === module) {
  cleanupVerifications()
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
