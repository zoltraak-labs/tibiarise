import type { Prisma } from "@tibiarise/database";
import {
  addDays,
  lastServerSaveDay,
  planHistoryFixes,
} from "@tibiarise/shared";
import { getCharacterImageStore } from "@/services/character-images/storage";

/**
 * Removes what an owner attached to their characters: photos, overlay
 * configs, party memberships and (unless kept) profit entries. The public,
 * cron-scraped data (Character row, experience history) stays.
 *
 * Runs inside the caller's transaction. Returns the storage keys of the
 * deleted photos: delete them with `deleteStoredImages` only after the
 * transaction commits, so a rollback never leaves rows pointing at
 * missing files.
 */
export async function clearOwnerData(
  tx: Prisma.TransactionClient,
  characterIds: string[],
  options: { keepProfitEntries?: boolean } = {},
): Promise<string[]> {
  if (characterIds.length === 0) return [];
  const where = { characterId: { in: characterIds } };

  const images = await tx.characterImage.findMany({
    where,
    select: { storageKey: true },
  });
  // Reports cascade with their image.
  await tx.characterImage.deleteMany({ where });
  if (!options.keepProfitEntries) {
    await tx.profitEntry.deleteMany({ where });
  }
  await tx.partyMember.deleteMany({ where });
  await tx.overlayConfig.deleteMany({ where });

  return images
    .map((image) => image.storageKey)
    .filter((key): key is string => Boolean(key));
}

/**
 * Removes what earlier owners left on a character the current owner claimed:
 * photos and profit entries created before the current verification, and
 * party memberships and overlay configs of other users. The current owner's
 * own data stays. Clears `previousOwnerId`.
 *
 * Runs inside the caller's transaction and returns the storage keys of the
 * deleted photos, like `clearOwnerData`.
 */
export async function clearPreviousOwnerData(
  tx: Prisma.TransactionClient,
  character: { id: string; userId: string | null; verifiedAt: Date | null },
): Promise<string[]> {
  const characterId = character.id;
  // Without a current owner nothing on the character is theirs.
  const claimedAt = character.verifiedAt ?? new Date();
  const notOwner = character.userId ? { not: character.userId } : undefined;

  const images = await tx.characterImage.findMany({
    where: { characterId, createdAt: { lt: claimedAt } },
    select: { storageKey: true },
  });
  await tx.characterImage.deleteMany({
    where: { characterId, createdAt: { lt: claimedAt } },
  });
  await tx.profitEntry.deleteMany({
    where: { characterId, createdAt: { lt: claimedAt } },
  });
  await tx.partyMember.deleteMany({
    where: { characterId, ...(notOwner ? { userId: notOwner } : {}) },
  });
  await tx.overlayConfig.deleteMany({
    where: { characterId, ...(notOwner ? { userId: notOwner } : {}) },
  });
  await tx.character.update({
    where: { id: characterId },
    data: { previousOwnerId: null },
  });

  return images
    .map((image) => image.storageKey)
    .filter((key): key is string => Boolean(key));
}

/**
 * Deletes the experience history from before the current owner's
 * verification, so streak, records and averages start over with them. The
 * cycle that was open at the verification mixes both owners' play: it stays
 * as the baseline the new history counts from, with no gain of its own.
 * Then the remaining rows and Character.streak are recomputed with the
 * highscores cron's rules.
 *
 * Runs inside the caller's transaction. Returns the number of rows deleted.
 */
export async function clearPreviousOwnerHistory(
  tx: Prisma.TransactionClient,
  character: { id: string; verifiedAt: Date | null },
  now: Date = new Date(),
): Promise<number> {
  const characterId = character.id;
  const claimedAt = character.verifiedAt ?? now;
  const firstKey = addDays(lastServerSaveDay(claimedAt), 1);

  const { count } = await tx.dailyExperience.deleteMany({
    where: {
      characterId,
      OR: [
        { dateKey: { lt: firstKey } },
        // Legacy rows have no cycle key, only their run timestamp.
        { dateKey: null, date: { lt: claimedAt.toISOString() } },
      ],
    },
  });

  const rows = await tx.dailyExperience.findMany({
    where: { characterId },
    select: {
      id: true,
      characterId: true,
      dateKey: true,
      date: true,
      value: true,
      xpGained: true,
      spanDays: true,
      streak: true,
    },
  });
  const history = rows
    .map(({ date, ...row }) => ({
      ...row,
      dateKey: row.dateKey ?? date.slice(0, 10),
    }))
    .sort(
      (left, right) =>
        left.dateKey.localeCompare(right.dateKey) ||
        left.id.localeCompare(right.id),
    );
  const plan = planHistoryFixes(history, now);

  if (plan.fixes.length > 0) {
    await tx.$executeRaw`
      UPDATE "DailyExperience" AS de SET
        "xpGained" = v.gain, "spanDays" = v.span, streak = v.streak
      FROM unnest(
        ${plan.fixes.map((fix) => fix.id)}::text[],
        ${plan.fixes.map((fix) => fix.xpGained.toString())}::bigint[],
        ${plan.fixes.map((fix) => fix.spanDays)}::int[],
        ${plan.fixes.map((fix) => fix.streak)}::int[]
      ) AS v(id, gain, span, streak)
      WHERE de.id = v.id
    `;
  }
  await tx.character.update({
    where: { id: characterId },
    data: { streak: plan.characterStreak },
  });
  return count;
}

/** Best-effort deletion of stored photo files. A failure only leaves an orphan. */
export async function deleteStoredImages(keys: string[]): Promise<void> {
  const store = getCharacterImageStore();
  if (!store) return;
  for (const key of keys) {
    await store.delete(key).catch((error) => {
      console.error("Character image file delete failed:", error);
    });
  }
}
