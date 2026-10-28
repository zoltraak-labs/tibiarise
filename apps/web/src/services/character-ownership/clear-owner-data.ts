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
