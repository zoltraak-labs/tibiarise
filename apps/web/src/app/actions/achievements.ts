"use server";

import { BADGE_ORDER, type BadgeId } from "@tibiarise/shared";
import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@/auth";
import { FEATURED_MAX } from "@/lib/achievements-ui";
import { prisma } from "@/lib/db";
import { CHARACTER_PROFILE_TAG } from "@/services/character/get-character-profile";

export type FeatureResult =
  | { ok: true; featured: BadgeId[] }
  | { ok: false; error: "unauthorized" | "forbidden" | "invalid" };

/**
 * Pins up to three earned achievements to the profile of a character. Only
 * the verified owner can do it, and only with achievements already earned.
 */
export async function setFeaturedAchievements(
  characterId: string,
  ids: string[],
): Promise<FeatureResult> {
  const session = await auth();
  if (!session?.user?.email) return { ok: false, error: "unauthorized" };

  const unique = [...new Set(ids)];
  const valid = unique.every((id) =>
    (BADGE_ORDER as readonly string[]).includes(id),
  );
  if (!valid || unique.length > FEATURED_MAX) {
    return { ok: false, error: "invalid" };
  }

  const character = await prisma.character.findUnique({
    where: { id: characterId },
    select: {
      name: true,
      verified: true,
      user: { select: { email: true, showProfitOnHome: true } },
      achievements: { select: { badgeId: true, tier: true } },
    },
  });
  if (!character?.verified || character.user?.email !== session.user.email) {
    return { ok: false, error: "forbidden" };
  }

  const earned = new Set(
    character.achievements
      .filter((row) => row.tier !== "none")
      .filter(
        (row) =>
          row.badgeId !== "cacador_de_ouro" || character.user?.showProfitOnHome,
      )
      .map((row) => row.badgeId),
  );
  if (!unique.every((id) => earned.has(id))) {
    return { ok: false, error: "invalid" };
  }

  await prisma.character.update({
    where: { id: characterId },
    data: { featuredAchievements: unique },
  });
  revalidateTag(CHARACTER_PROFILE_TAG, { expire: 0 });
  revalidatePath(`/character/${character.name}`);
  return { ok: true, featured: unique as BadgeId[] };
}
