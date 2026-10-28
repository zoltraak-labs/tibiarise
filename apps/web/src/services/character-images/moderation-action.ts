import { revalidateTag } from "next/cache";
import { CHARACTER_PROFILE_TAG } from "@/services/character/get-character-profile";
import {
  deleteCharacterImage,
  hideCharacterImage,
  restoreCharacterImage,
} from "./moderation";
import { CHARACTER_IMAGES_TAG } from "./storage";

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
    revalidateTag(CHARACTER_PROFILE_TAG, { expire: 0 });
    revalidateTag(CHARACTER_IMAGES_TAG, { expire: 0 });
  }
  return result;
}
