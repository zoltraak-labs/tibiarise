import { prisma } from "@/lib/db";
import { revalidateCharacters } from "@/services/character/character-cache";
import {
  deleteCharacterImage,
  hideCharacterImage,
  restoreCharacterImage,
} from "./moderation";

export const MODERATION_ACTIONS = ["hide", "restore", "delete"] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export type ModerationActionResult =
  | "ok"
  | "notFound"
  | "noFile"
  | "invalidAction";

/** Runs a moderator decision and expires the pages that show photos. */
export async function runModerationAction(
  imageId: string,
  action: string,
): Promise<ModerationActionResult> {
  let result: ModerationActionResult;
  // Read first: a delete removes the row.
  const owner = await prisma.characterImage.findUnique({
    where: { id: imageId },
    select: { characterId: true },
  });
  if (action === "hide") {
    result = (await hideCharacterImage(imageId)) ? "ok" : "notFound";
  } else if (action === "restore") {
    const restored = await restoreCharacterImage(imageId);
    result = restored === "restored" ? "ok" : restored;
  } else if (action === "delete") {
    result = (await deleteCharacterImage(imageId)) ? "ok" : "notFound";
  } else {
    return "invalidAction";
  }

  if (result === "ok") {
    if (owner) await revalidateCharacters([owner.characterId]);
  }
  return result;
}
