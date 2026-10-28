import { prisma } from "@tibiarise/database";
import "dotenv/config";
import {
  decideOwnership,
  normalizeAccountCreated,
} from "./lib/ownership-check";
import { fetchCharacter, positiveInteger } from "./lib/tibiadata-character";

// One run checks the characters checked longest ago, so a daily run covers
// every verified character once per (verified count / batch size) days.
const BATCH_SIZE = positiveInteger("OWNERSHIP_CHECK_BATCH_SIZE", 500);

/**
 * Ends the verification of a sold character, so the seller no longer
 * controls its page. Nothing else is removed: photos, parties, overlays and
 * profit history stay until whoever claims the character next decides to
 * clear them from the dashboard.
 */
async function lapseOwnership(characterId: string, ownerId: string) {
  // Conditional on the owner, so a verification that landed during the
  // TibiaData request is never undone.
  const { count } = await prisma.character.updateMany({
    where: { id: characterId, userId: ownerId, verified: true },
    data: {
      userId: null,
      verified: false,
      verifiedAt: null,
      lapsedOwnerId: ownerId,
      lastTradedFlag: null,
      verificationAccountCreated: null,
      ownershipCheckedAt: new Date(),
    },
  });
  return count > 0;
}

export async function checkCharacterOwnership(): Promise<{
  success: boolean;
  message: string;
  checked: number;
  lapsed: number;
  failed: number;
  executionTime: number;
}> {
  console.log("Starting checkCharacterOwnership job");
  const startTime = Date.now();
  let checked = 0;
  let lapsed = 0;
  let failed = 0;

  try {
    const characters = await prisma.character.findMany({
      where: { verified: true, userId: { not: null } },
      orderBy: [{ ownershipCheckedAt: { sort: "asc", nulls: "first" } }],
      take: BATCH_SIZE,
      select: {
        id: true,
        name: true,
        userId: true,
        lastTradedFlag: true,
        verificationAccountCreated: true,
      },
    });

    for (const character of characters) {
      const ownerId = character.userId;
      if (!ownerId) continue;

      const upstream = await fetchCharacter(character.name);
      if (upstream === "failed") {
        failed++;
        continue;
      }
      checked++;

      // Missing upstream usually means a rename the highscores cron has not
      // caught up with yet. Not a sale: check again next run.
      if (upstream === null) {
        await prisma.character.update({
          where: { id: character.id },
          data: { ownershipCheckedAt: new Date() },
        });
        continue;
      }

      const traded = upstream.character.traded;
      const decision = decideOwnership(
        {
          lastTradedFlag: character.lastTradedFlag,
          accountCreated: character.verificationAccountCreated,
        },
        {
          // TibiaData omits `traded` when it is false, so absence means
          // "never sold through the Bazaar", not "unknown".
          traded: traded === true,
          accountCreated: normalizeAccountCreated(
            upstream.account_information?.created,
          ),
        },
      );

      if (decision.kind === "sold") {
        if (await lapseOwnership(character.id, ownerId)) {
          lapsed++;
          console.log(
            `Verification lapsed for ${character.name} (${decision.reason})`,
          );
        }
        continue;
      }

      await prisma.character.updateMany({
        where: { id: character.id, userId: ownerId },
        data: {
          lastTradedFlag: decision.baseline.lastTradedFlag,
          verificationAccountCreated: decision.baseline.accountCreated,
          ownershipCheckedAt: new Date(),
        },
      });
    }

    const executionTime = (Date.now() - startTime) / 1000;
    const message = `Checked ${checked} verified characters, ${lapsed} lapsed, ${failed} failed in ${executionTime.toFixed(2)}s`;
    console.log(message);
    return {
      // Upstream outages are retried next run; only a total failure fails.
      success: failed === 0 || checked > 0,
      message,
      checked,
      lapsed,
      failed,
      executionTime,
    };
  } catch (error) {
    const executionTime = (Date.now() - startTime) / 1000;
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Character ownership check failed:", errorMessage);
    return {
      success: false,
      message: `Failed to check character ownership: ${errorMessage}`,
      checked,
      lapsed,
      failed,
      executionTime,
    };
  }
}

// Run standalone
if (require.main === module) {
  checkCharacterOwnership()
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
