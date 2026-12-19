import { type SocialLinks, sanitizeSocialLinks } from "@tibiarise/shared";
import { prisma } from "@/lib/db";
import { revalidateCharacters } from "@/services/character/character-cache";
import { toTier } from "./rows";
import type { SocialSettingsData } from "./types";

export async function getSocialSettings(
  email: string,
): Promise<SocialSettingsData | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      followAsCharacterId: true,
      socialLinks: true,
      showOtherCharacters: true,
      showFollowing: true,
      showFollowers: true,
      characters: {
        orderBy: { level: "desc" },
        select: {
          id: true,
          name: true,
          vocation: true,
          world: true,
          level: true,
          verified: true,
          frameTier: true,
          showSocialLinks: true,
          hiddenFromOwnerList: true,
        },
      },
    },
  });
  if (!user) return null;
  return {
    followAsCharacterId: user.followAsCharacterId,
    links: sanitizeSocialLinks(user.socialLinks),
    showOtherCharacters: user.showOtherCharacters,
    showFollowing: user.showFollowing,
    showFollowers: user.showFollowers,
    characters: user.characters.map((c) => ({
      id: c.id,
      name: c.name,
      vocation: c.vocation,
      world: c.world,
      level: c.level,
      verified: c.verified ?? false,
      tier: toTier(c.frameTier),
      showSocialLinks: c.showSocialLinks,
      hiddenFromOwnerList: c.hiddenFromOwnerList,
    })),
  };
}

export interface SocialSettingsInput {
  followAsCharacterId: string | null;
  links: SocialLinks;
  showOtherCharacters: boolean;
  showFollowing: boolean;
  showFollowers: boolean;
  /** Per character id: show the social links, and appear in the owner list. */
  characters: {
    id: string;
    showSocialLinks: boolean;
    hiddenFromOwnerList: boolean;
  }[];
}

/** Saves everything the "Perfil social" page edits, only for characters the user owns. */
export async function saveSocialSettings(
  email: string,
  input: SocialSettingsInput,
): Promise<"ok" | "unknown_user" | "invalid_character"> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, characters: { select: { id: true } } },
  });
  if (!user) return "unknown_user";
  const owned = new Set(user.characters.map((c) => c.id));
  if (
    (input.followAsCharacterId && !owned.has(input.followAsCharacterId)) ||
    input.characters.some((c) => !owned.has(c.id))
  ) {
    return "invalid_character";
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        followAsCharacterId: input.followAsCharacterId,
        socialLinks: sanitizeSocialLinks(input.links),
        showOtherCharacters: input.showOtherCharacters,
        showFollowing: input.showFollowing,
        showFollowers: input.showFollowers,
      },
    }),
    ...input.characters.map((c) =>
      prisma.character.update({
        where: { id: c.id },
        data: {
          showSocialLinks: c.showSocialLinks,
          hiddenFromOwnerList: c.hiddenFromOwnerList,
        },
      }),
    ),
  ]);
  await revalidateCharacters([...owned]);
  return "ok";
}
