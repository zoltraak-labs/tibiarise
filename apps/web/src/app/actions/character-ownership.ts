"use server";

import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/session-user";
import { CHARACTER_PROFILE_TAG } from "@/services/character/get-character-profile";
import { CHARACTER_IMAGES_TAG } from "@/services/character-images/storage";
import {
  clearOwnerData,
  clearPreviousOwnerData,
  clearPreviousOwnerHistory,
  deleteStoredImages,
} from "@/services/character-ownership/clear-owner-data";

/**
 * Lets the owner of a character bought on the Char Bazaar remove what the
 * seller left on it: photos, parties, overlays and profit history, and with
 * `history` also the experience history from before their verification.
 * Never runs on its own; the owner decides from the dashboard.
 */
export async function clearPreviousOwnerDataAction(
  characterId: string,
  options: { history?: boolean } = {},
): Promise<{ ok: boolean }> {
  const userId = await getSessionUserId();
  if (!userId) return { ok: false };

  const keys = await prisma.$transaction(async (tx) => {
    const character = await tx.character.findFirst({
      where: {
        id: characterId,
        userId,
        verified: true,
        previousOwnerId: { not: null },
      },
      select: { id: true, userId: true, verifiedAt: true },
    });
    if (!character) return null;
    if (options.history) await clearPreviousOwnerHistory(tx, character);
    return clearPreviousOwnerData(tx, character);
  });
  if (keys === null) return { ok: false };

  revalidateTag(CHARACTER_PROFILE_TAG, { expire: 0 });
  revalidateTag(CHARACTER_IMAGES_TAG, { expire: 0 });
  await deleteStoredImages(keys);
  return { ok: true };
}

/**
 * Removes a character from the owner's account: its photos, party
 * memberships, overlays and profit entries go, and the character is released
 * (no owner, not verified). The Character row and its experience history stay,
 * since they come from the public highscores and anyone can claim it again.
 */
export async function removeCharacterAction(
  characterId: string,
): Promise<{ ok: boolean }> {
  const userId = await getSessionUserId();
  if (!userId) return { ok: false };

  const keys = await prisma.$transaction(async (tx) => {
    const character = await tx.character.findFirst({
      where: { id: characterId, userId },
      select: { id: true },
    });
    if (!character) return null;
    const stored = await clearOwnerData(tx, [character.id]);
    await tx.character.update({
      where: { id: character.id },
      data: {
        userId: null,
        verified: false,
        verifiedAt: null,
        lastTradedFlag: null,
        verificationAccountCreated: null,
        featuredAchievements: [],
      },
    });
    return stored;
  });
  if (keys === null) return { ok: false };

  revalidateTag(CHARACTER_PROFILE_TAG, { expire: 0 });
  revalidateTag(CHARACTER_IMAGES_TAG, { expire: 0 });
  await deleteStoredImages(keys);
  return { ok: true };
}
