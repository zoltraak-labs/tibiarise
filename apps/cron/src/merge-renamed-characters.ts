import { prisma } from "@tibiarise/database";
import "dotenv/config";
import { closedSnapshotDateKey } from "@tibiarise/shared";
import { recomputeHistory } from "./backfill-snapshots";
import {
  decideRename,
  imagesToDrop,
  joinFormerNames,
  mergedOwnership,
  snapshotsToDrop,
} from "./lib/character-merge";
import { notifyCanonicalCharacters } from "./lib/indexnow";
import { mergeWeeklyRange } from "./lib/merge-weekly-range";
import { fetchCharacter, positiveInteger } from "./lib/tibiadata-character";

/**
 * Finds characters that changed name and joins their rows.
 *
 * A rename leaves the old row behind whenever the new name got a row of its
 * own first: someone verified the new name, or the highscores cron could not
 * read the character's former names that run. The old row keeps the history,
 * parties and profit, the new one keeps getting snapshots, and the profile of
 * the old name redirects to the new, empty one.
 *
 * Candidates are rows missing from the latest closed cycle (renamed rows stop
 * getting snapshots under the old name). Each is checked once per stretch of
 * absence, rows with an owner, parties or profit first. TibiaData answers an
 * old name with the character under its current name, so one request per
 * candidate tells a rename apart.
 *
 * RENAME_CHECK_LIMIT caps the requests per run (300). Raise it for a one-off
 * run that works through an old backlog.
 */

const CHECK_LIMIT = positiveInteger("RENAME_CHECK_LIMIT", 300);

type Candidate = {
  id: string;
  name: string;
};

async function findCandidates(now: Date): Promise<Candidate[]> {
  const closedKey = closedSnapshotDateKey(now);
  return prisma.$queryRaw<Candidate[]>`
    SELECT c.id, c.name
    FROM "Character" c
    LEFT JOIN LATERAL (
      SELECT COALESCE(d."dateKey", substring(d.date from 1 for 10)) AS key,
        COALESCE(d."observedAt", d."createdAt") AS seen
      FROM "DailyExperience" d
      WHERE d."characterId" = c.id
      ORDER BY d.date DESC
      LIMIT 1
    ) latest ON true
    WHERE (latest.key IS NULL OR latest.key < ${closedKey})
      AND (
        c."renameCheckedAt" IS NULL
        OR (latest.seen IS NOT NULL AND c."renameCheckedAt" < latest.seen)
      )
    ORDER BY
      (
        c."userId" IS NOT NULL
        OR c."lapsedOwnerId" IS NOT NULL
        OR EXISTS (SELECT 1 FROM "PartyMember" m WHERE m."characterId" = c.id)
        OR EXISTS (SELECT 1 FROM "ProfitEntry" p WHERE p."characterId" = c.id)
      ) DESC,
      latest.seen DESC NULLS LAST
    LIMIT ${CHECK_LIMIT}
  `;
}

/** Whether a row got a snapshot in the latest closed cycle (or has none yet). */
async function isLive(characterId: string, now: Date): Promise<boolean> {
  const latest = await prisma.dailyExperience.findFirst({
    where: { characterId },
    orderBy: { date: "desc" },
    select: { dateKey: true, date: true },
  });
  if (!latest) return true;
  const key = latest.dateKey ?? latest.date.slice(0, 10);
  return key >= closedSnapshotDateKey(now);
}

const CHARACTER_FIELDS = {
  id: true,
  name: true,
  world: true,
  level: true,
  experience: true,
  vocation: true,
  formerNames: true,
  formerWorlds: true,
  createdAt: true,
  updatedAt: true,
  userId: true,
  verified: true,
  verifiedAt: true,
  lastTradedFlag: true,
  verificationAccountCreated: true,
  ownershipCheckedAt: true,
  lapsedOwnerId: true,
  previousOwnerId: true,
} as const;

/**
 * Joins `absorbedId` into `survivorId` and gives the survivor the current
 * name. One transaction: either both rows are joined or nothing changes.
 * Returns storage keys of photos dropped on a kind collision. This service
 * has no access to object storage, so the caller only logs them.
 */
export async function mergeCharacterRows(input: {
  survivorId: string;
  absorbedId: string;
  name: string;
  world: string;
  formerNames: string[];
}): Promise<string[]> {
  return prisma.$transaction(async (tx) => {
    const [survivor, absorbed] = await Promise.all([
      tx.character.findUniqueOrThrow({
        where: { id: input.survivorId },
        select: CHARACTER_FIELDS,
      }),
      tx.character.findUniqueOrThrow({
        where: { id: input.absorbedId },
        select: CHARACTER_FIELDS,
      }),
    ]);

    // Preserve throttling and move only the latest level per cycle.
    await tx.$executeRaw`
      UPDATE "Character" s
      SET "levelVisitAttemptAt" = GREATEST(s."levelVisitAttemptAt", a."levelVisitAttemptAt"),
          "levelCronAttemptAt" = GREATEST(s."levelCronAttemptAt", a."levelCronAttemptAt")
      FROM "Character" a
      WHERE s.id = ${survivor.id}
        AND a.id = ${absorbed.id}`;
    // On a tie, keep the survivor's observation.
    await tx.$executeRaw`
      DELETE FROM "DailyCharacterLevel" losing
      USING "DailyCharacterLevel" s, "DailyCharacterLevel" a
      WHERE s."characterId" = ${survivor.id}
        AND a."characterId" = ${absorbed.id}
        AND s."dateKey" = a."dateKey"
        AND losing.id = CASE
          WHEN a."observedAt" > s."observedAt" THEN s.id
          ELSE a.id
        END`;
    await tx.dailyCharacterLevel.updateMany({
      where: { characterId: absorbed.id },
      data: { characterId: survivor.id },
    });

    // Snapshots: one row per cycle, the newer observation wins.
    const snapshotSelect = {
      id: true,
      dateKey: true,
      date: true,
      observedAt: true,
    } as const;
    const [survivorRows, absorbedRows] = await Promise.all([
      tx.dailyExperience.findMany({
        where: { characterId: survivor.id },
        select: snapshotSelect,
      }),
      tx.dailyExperience.findMany({
        where: { characterId: absorbed.id },
        select: snapshotSelect,
      }),
    ]);
    const dropRows = snapshotsToDrop(survivorRows, absorbedRows);
    if (dropRows.length > 0) {
      await tx.dailyExperience.deleteMany({ where: { id: { in: dropRows } } });
    }
    await tx.dailyExperience.updateMany({
      where: { characterId: absorbed.id },
      data: { characterId: survivor.id },
    });

    await tx.profitEntry.updateMany({
      where: { characterId: absorbed.id },
      data: { characterId: survivor.id },
    });
    await tx.overlayConfig.updateMany({
      where: { characterId: absorbed.id },
      data: { characterId: survivor.id },
    });

    // A party holds a character once: where both rows are members, keep
    // the survivor's membership and carry over a leader flag.
    const [survivorMembers, absorbedMembers] = await Promise.all([
      tx.partyMember.findMany({
        where: { characterId: survivor.id },
        select: { id: true, partyId: true },
      }),
      tx.partyMember.findMany({
        where: { characterId: absorbed.id },
        select: { id: true, partyId: true, isLeader: true },
      }),
    ]);
    const survivorByParty = new Map(
      survivorMembers.map((member) => [member.partyId, member.id]),
    );
    const overlapping = absorbedMembers.filter((member) =>
      survivorByParty.has(member.partyId),
    );
    for (const member of overlapping) {
      if (member.isLeader) {
        await tx.partyMember.update({
          where: { id: survivorByParty.get(member.partyId) },
          data: { isLeader: true },
        });
      }
    }
    if (overlapping.length > 0) {
      await tx.partyMember.deleteMany({
        where: { id: { in: overlapping.map((member) => member.id) } },
      });
    }
    await tx.partyMember.updateMany({
      where: { characterId: absorbed.id },
      data: { characterId: survivor.id },
    });

    // Photos: one per kind. The side that ends up owning the row keeps its.
    const ownership = mergedOwnership(survivor, absorbed);
    const keepAbsorbed =
      ownership.userId === absorbed.userId && !!absorbed.userId;
    const imageSelect = { id: true, kind: true, storageKey: true } as const;
    const [survivorImages, absorbedImages] = await Promise.all([
      tx.characterImage.findMany({
        where: { characterId: survivor.id },
        select: imageSelect,
      }),
      tx.characterImage.findMany({
        where: { characterId: absorbed.id },
        select: imageSelect,
      }),
    ]);
    const dropImages = imagesToDrop(
      survivorImages,
      absorbedImages,
      keepAbsorbed,
    );
    if (dropImages.length > 0) {
      await tx.characterImage.deleteMany({
        where: { id: { in: dropImages.map((image) => image.id) } },
      });
    }
    await tx.characterImage.updateMany({
      where: { characterId: absorbed.id },
      data: { characterId: survivor.id },
    });

    for (const statement of mergeWeeklyRange(survivor.id, [absorbed.id])) {
      await tx.$executeRaw(statement);
    }

    // The absorbed row holds the current name, so it goes before the
    // survivor takes it. The newer row carries the cron's latest values.
    await tx.character.delete({ where: { id: absorbed.id } });
    const fresher =
      absorbed.updatedAt > survivor.updatedAt ? absorbed : survivor;
    const formerWorlds = [
      ...new Set(
        [
          ...survivor.formerWorlds,
          ...absorbed.formerWorlds,
          survivor.world,
          absorbed.world,
        ].filter((world) => world !== input.world),
      ),
    ];
    await tx.character.update({
      where: { id: survivor.id },
      data: {
        name: input.name,
        world: input.world,
        formerWorlds,
        formerNames: joinFormerNames(
          input.name,
          survivor.formerNames,
          absorbed.formerNames,
          [survivor.name, absorbed.name],
          input.formerNames,
        ),
        level: fresher.level,
        experience: fresher.experience,
        vocation: fresher.vocation ?? survivor.vocation,
        ...ownership,
        renameCheckedAt: new Date(),
      },
    });

    return dropImages
      .map((image) => image.storageKey)
      .filter((key): key is string => Boolean(key));
  });
}

export async function mergeRenamedCharacters(): Promise<{
  success: boolean;
  message: string;
  checked: number;
  renamed: number;
  merged: number;
  failed: number;
  executionTime: number;
}> {
  const startTime = Date.now();
  const now = new Date();
  let checked = 0;
  let renamed = 0;
  let merged = 0;
  let failed = 0;
  // Canonical profile URLs that moved, for verified (indexable) characters.
  const notify: string[] = [];

  const candidates = await findCandidates(now);
  console.log(`Checking ${candidates.length} characters for a rename`);

  for (const candidate of candidates) {
    const upstream = await fetchCharacter(candidate.name);
    const decision = decideRename(
      candidate.name,
      upstream === "failed" || upstream === null
        ? upstream
        : upstream.character,
    );
    if (decision.kind === "retry") {
      failed++;
      continue;
    }
    checked++;

    try {
      if (decision.kind === "renamed") {
        const current = await prisma.character.findFirst({
          where: {
            name: { equals: decision.name, mode: "insensitive" },
            id: { not: candidate.id },
          },
          select: { id: true, createdAt: true },
        });

        if (!current) {
          const row = await prisma.character.findUniqueOrThrow({
            where: { id: candidate.id },
            select: {
              formerNames: true,
              world: true,
              formerWorlds: true,
              verified: true,
            },
          });
          await prisma.character.update({
            where: { id: candidate.id },
            data: {
              name: decision.name,
              formerNames: joinFormerNames(
                decision.name,
                row.formerNames,
                [candidate.name],
                decision.formerNames,
              ),
              ...(row.world !== decision.world
                ? {
                    world: decision.world,
                    formerWorlds: [
                      ...new Set([...row.formerWorlds, row.world]),
                    ],
                  }
                : {}),
            },
          });
          renamed++;
          if (row.verified) notify.push(candidate.name, decision.name);
          console.log(`Renamed ${candidate.name} -> ${decision.name}`);
        } else if (await isLive(current.id, now)) {
          const candidateRow = await prisma.character.findUniqueOrThrow({
            where: { id: candidate.id },
            select: { createdAt: true },
          });
          // The older row is the one with the history behind it.
          const [survivorId, absorbedId] =
            candidateRow.createdAt <= current.createdAt
              ? [candidate.id, current.id]
              : [current.id, candidate.id];
          const orphaned = await mergeCharacterRows({
            survivorId,
            absorbedId,
            name: decision.name,
            world: decision.world,
            formerNames: decision.formerNames,
          });
          await recomputeHistory([survivorId], now);
          merged++;
          const survivor = await prisma.character.findUnique({
            where: { id: survivorId },
            select: { verified: true },
          });
          if (survivor?.verified) notify.push(candidate.name, decision.name);
          console.log(`Merged ${candidate.name} into ${decision.name}`);
          if (orphaned.length > 0) {
            console.warn(
              `Photos replaced in the merge, files left in storage: ${orphaned.join(", ")}`,
            );
          }
          continue;
        } else {
          // The row under the new name is stale too: it may be another
          // character that once had that name. Joining them would mix two
          // histories, so leave both for a person to look at.
          console.warn(
            `Not merging ${candidate.name}: the row named ${decision.name} is not on the latest highscores`,
          );
        }
      }

      await prisma.character.update({
        where: { id: candidate.id },
        data: { renameCheckedAt: new Date() },
      });
    } catch (error) {
      failed++;
      console.error(
        `Rename check for ${candidate.name} failed:`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  if (notify.length > 0) {
    await notifyCanonicalCharacters([...new Set(notify)]).catch((error) => {
      console.warn("IndexNow notification failed", error);
    });
  }

  const executionTime = (Date.now() - startTime) / 1000;
  const message = `Checked ${checked} characters for renames: ${renamed} renamed, ${merged} merged, ${failed} failed in ${executionTime.toFixed(1)}s`;
  console.log(message);
  return {
    // Upstream outages are retried next run; only a total failure fails.
    success: failed === 0 || checked > 0,
    message,
    checked,
    renamed,
    merged,
    failed,
    executionTime,
  };
}

// Run standalone
if (require.main === module) {
  mergeRenamedCharacters()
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
