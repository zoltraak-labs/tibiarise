import type { Prisma } from "@tibiarise/database";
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
