"use server";

import {
  BADGE_ORDER,
  BADGE_TIER_ORDER,
  type BadgeId,
  type BadgeTier,
} from "@tibiarise/shared";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { FEATURED_MAX } from "@/lib/achievements-ui";
import { prisma } from "@/lib/db";
import { revalidateCharacterNames } from "@/services/character/character-cache";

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
  revalidateCharacterNames([character.name]);
  revalidatePath(`/character/${character.name}`);
  return { ok: true, featured: unique as BadgeId[] };
}

export type FrameChoiceResult =
  | { ok: true; chosen: BadgeTier | null }
  | { ok: false; error: "unauthorized" | "invalid" };

/**
 * Picks the frame the profiles of the user's characters show. Any tier up to
 * the highest one earned by one of their characters is allowed; each profile
 * still caps it at what that character earned. Choosing the highest tier
 * clears the choice, so the frame keeps following new tiers.
 */
export async function setProfileFrame(
  tier: string,
): Promise<FrameChoiceResult> {
  const session = await auth();
  if (!session?.user?.email) return { ok: false, error: "unauthorized" };
  const order = BADGE_TIER_ORDER as readonly string[];
  if (!order.includes(tier)) return { ok: false, error: "invalid" };

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      characters: { select: { name: true, frameTier: true } },
    },
  });
  if (!user) return { ok: false, error: "unauthorized" };
  const best = Math.max(
    0,
    ...user.characters.map((c) => order.indexOf(c.frameTier ?? "none")),
  );
  if (order.indexOf(tier) > best) return { ok: false, error: "invalid" };

  const chosen = order.indexOf(tier) === best ? null : (tier as BadgeTier);
  await prisma.user.update({
    where: { id: user.id },
    data: { profileFrame: chosen },
  });
  revalidateCharacterNames(user.characters.map((c) => c.name));
  return { ok: true, chosen };
}
