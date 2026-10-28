import { prisma } from "@tibiarise/database";
import "dotenv/config";
import { type TibiaDataCharacter, tibiaDataEndpoint } from "@tibiarise/shared";
import {
  decideOwnership,
  normalizeAccountCreated,
} from "./lib/ownership-check";
import {
  HttpResponseError,
  isRetryableRequestError,
  RequestScheduler,
  retryDelayMilliseconds,
} from "./lib/request-policy";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v4";

function positiveInteger(name: string, fallback: number): number {
  const configured = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(configured) && configured > 0 ? configured : fallback;
}

// One run checks the characters checked longest ago, so a daily run covers
// every verified character once per (verified count / batch size) days.
const BATCH_SIZE = positiveInteger("OWNERSHIP_CHECK_BATCH_SIZE", 500);
const REQUEST_CONCURRENCY = positiveInteger("OWNERSHIP_CHECK_CONCURRENCY", 1);
const MIN_REQUEST_INTERVAL_MS = positiveInteger(
  "OWNERSHIP_CHECK_INTERVAL_MS",
  1000,
);
const REQUEST_TIMEOUT_MS = positiveInteger("API_REQUEST_TIMEOUT_MS", 15_000);
const MAX_RETRIES = positiveInteger("API_MAX_RETRIES", 3);
const RETRY_BASE_DELAY_MS = positiveInteger("API_RETRY_BASE_DELAY_MS", 1000);
const RETRY_MAX_DELAY_MS = positiveInteger("API_RETRY_MAX_DELAY_MS", 30_000);

// The /character response as TibiaData sends it: account_information sits
// next to the character, inside the top-level `character` object.
type UpstreamCharacter = {
  character: TibiaDataCharacter["character"];
  account_information?: { created?: string } | null;
};

const scheduler = new RequestScheduler(
  REQUEST_CONCURRENCY,
  MIN_REQUEST_INTERVAL_MS,
);

/** The character on TibiaData, null when it doesn't exist, or "failed". */
async function fetchCharacter(
  name: string,
): Promise<UpstreamCharacter | null | "failed"> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await scheduler.run(() =>
        fetch(tibiaDataEndpoint.character(name, TIBIA_DATA_API_URL), {
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }),
      );
      if (response.status === 404) return null;
      if (!response.ok) {
        throw new HttpResponseError({
          status: response.status,
          statusText: response.statusText,
          retryAfter: response.headers.get("retry-after"),
        });
      }
      const body = (await response.json()) as {
        character?: Partial<UpstreamCharacter>;
      };
      const upstream = body.character;
      return upstream?.character?.name ? (upstream as UpstreamCharacter) : null;
    } catch (error) {
      if (attempt === MAX_RETRIES || !isRetryableRequestError(error)) {
        console.error(
          `Ownership check for ${name} failed:`,
          error instanceof Error ? error.message : error,
        );
        return "failed";
      }
      const delay = retryDelayMilliseconds({
        attempt,
        baseDelayMs: RETRY_BASE_DELAY_MS,
        maxDelayMs: RETRY_MAX_DELAY_MS,
        retryAfter:
          error instanceof HttpResponseError ? error.retryAfter : undefined,
      });
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return "failed";
}

/**
 * Ends the verification of a sold character. Ownership goes, and with it
 * what only the owner should see or publish: overlay configs (a public OBS
 * link), party memberships and photos (hidden here; their files are deleted
 * when someone verifies the character, or by a moderator, because this
 * service has no access to object storage). Profit entries stay until the
 * next verification, which keeps them only if the same user verifies again.
 */
async function lapseOwnership(characterId: string, ownerId: string) {
  return prisma.$transaction(async (tx) => {
    // Conditional on the owner, so a verification that landed during the
    // TibiaData request is never undone.
    const { count } = await tx.character.updateMany({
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
    if (count === 0) return false;

    await tx.overlayConfig.deleteMany({ where: { characterId } });
    await tx.partyMember.deleteMany({ where: { characterId } });
    await tx.characterImage.updateMany({
      where: { characterId, status: "visible" },
      data: { status: "hidden", moderatedAt: new Date() },
    });
    return true;
  });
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
