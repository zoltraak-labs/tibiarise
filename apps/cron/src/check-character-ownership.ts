import { outsideHighscore, prisma, recordLevel } from "@tibiarise/database";
import "dotenv/config";
import {
  lastServerSaveDay,
  liveLevelDateKey,
  serverSaveAt,
} from "@tibiarise/shared";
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
    const batch = await prisma.character.findMany({
      where: { verified: true, userId: { not: null } },
      orderBy: [
        { ownershipCheckedAt: { sort: "asc", nulls: "first" } },
        { id: "asc" },
      ],
      take: BATCH_SIZE,
      select: {
        id: true,
        name: true,
        world: true,
        verifiedAt: true,
        userId: true,
        lastTradedFlag: true,
        verificationAccountCreated: true,
      },
    });

    const now = new Date();
    const key = liveLevelDateKey(now);
    const save = serverSaveAt(lastServerSaveDay(now));
    const limit = Number(process.env.TRACK_DAILY_LIMIT ?? 0);
    const queue = new Map(batch.map((c) => [c.id, c]));
    const tracking = new Set<string>();
    if (Number.isSafeInteger(limit) && limit > 0) {
      // Prefer requests already due for ownership. Rotate the rest by
      // oldest attempt, counting failed attempts against today's limit.
      const targets = await prisma.$queryRaw<typeof batch>`
        SELECT c.id, c.name, c.world, c."verifiedAt", c."userId",
               c."lastTradedFlag", c."verificationAccountCreated"
        FROM "Character" c
        WHERE ${outsideHighscore(key)}
          AND (c."levelCronAttemptAt" IS NULL OR c."levelCronAttemptAt" < ${save})
          AND NOT EXISTS (
            SELECT FROM "DailyCharacterLevel"
            WHERE "characterId" = c.id AND "dateKey" = ${key}
          )
        ORDER BY (c.id = ANY(${batch.map((c) => c.id)}::text[])) DESC,
                 c."levelCronAttemptAt" NULLS FIRST,
                 c.id
        LIMIT GREATEST(0, ${limit} - (
          SELECT count(*)
          FROM "Character"
          WHERE "levelCronAttemptAt" >= ${save}
        ))`;
      for (const c of targets) {
        queue.set(c.id, c);
        tracking.add(c.id);
      }
    }

    for (const character of queue.values()) {
      const ownerId = character.userId;
      if (!ownerId) continue;
      const attempt = new Date();
      let track =
        tracking.has(character.id) && liveLevelDateKey(attempt) === key;
      if (track) {
        const updated = await prisma.$executeRaw`
          UPDATE "Character" c
          SET "levelCronAttemptAt" = ${attempt}
          WHERE c.id = ${character.id}
            AND c."userId" = ${ownerId}
            AND (c."levelCronAttemptAt" IS NULL OR c."levelCronAttemptAt" < ${save})
            AND ${outsideHighscore(key)}
            AND NOT EXISTS (
              SELECT FROM "DailyCharacterLevel"
              WHERE "characterId" = c.id AND "dateKey" = ${key}
            )`;
        track = updated === 1;
      }
      if (
        !track &&
        tracking.has(character.id) &&
        !batch.some((c) => c.id === character.id)
      )
        continue;

      const upstream = await fetchCharacter(character.name);
      const observedAt = new Date();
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
      if (track && liveLevelDateKey(observedAt) === key) {
        await recordLevel(
          prisma,
          { ...character, userId: ownerId },
          upstream.character,
          key,
          observedAt,
          "cron",
        );
      }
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
