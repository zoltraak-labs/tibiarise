import type { BadgeTier } from "@tibiarise/shared";
import { BADGE_TIER_ORDER } from "@tibiarise/shared";
import { prisma } from "@/lib/db";
import { characterImageUrl } from "@/services/character-images/storage";
import type { SocialCharacter } from "./types";

export function toTier(value: string | null | undefined): BadgeTier {
  return (BADGE_TIER_ORDER as readonly string[]).includes(value ?? "")
    ? (value as BadgeTier)
    : "none";
}

/** Avatar URL per character id, for the visible avatars among `ids`. */
export async function avatarsFor(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.characterImage.findMany({
    where: { characterId: { in: ids }, kind: "avatar", status: "visible" },
    select: { characterId: true, id: true, url: true },
  });
  return new Map(rows.map((r) => [r.characterId, characterImageUrl(r)]));
}

export interface RawCharacter {
  id: string;
  name: string;
  vocation: string | null;
  world: string;
  level: number;
  verified: boolean | null;
  frameTier: string | null;
}

export function toSocialCharacter(
  row: RawCharacter,
  avatars: Map<string, string>,
): SocialCharacter {
  return {
    id: row.id,
    name: row.name,
    vocation: row.vocation,
    world: row.world,
    level: row.level,
    verified: row.verified ?? false,
    tier: toTier(row.frameTier),
    avatarUrl: avatars.get(row.id) ?? null,
  };
}

export const CHARACTER_SELECT = {
  id: true,
  name: true,
  vocation: true,
  world: true,
  level: true,
  verified: true,
  frameTier: true,
} as const;
