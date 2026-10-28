import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";

/** glass, solid and minimal style the block layout; card and banner swap it for the RiseCard. */
export const OVERLAY_STYLES = [
  "glass",
  "solid",
  "minimal",
  "card",
  "banner",
] as const;
export const OVERLAY_COLORS = ["vocation", "brand", "gold", "green"] as const;
export const OVERLAY_BLOCKS = [
  "characterBar",
  "goal",
  "latestAchievement",
  "personalRecord",
] as const;

export type OverlayStyle = (typeof OVERLAY_STYLES)[number];
export type OverlayColor = (typeof OVERLAY_COLORS)[number];
export type OverlayBlocks = Partial<
  Record<(typeof OVERLAY_BLOCKS)[number], boolean>
>;

export type OverlayConfigInput = {
  characterId: string;
  style: OverlayStyle;
  color: OverlayColor;
  blocks: OverlayBlocks;
};

/** Random secret that goes in the OBS browser-source URL. */
export function newOverlayToken(): string {
  return randomBytes(24).toString("base64url");
}

export function sanitizeBlocks(input: unknown): OverlayBlocks {
  if (!input || typeof input !== "object") return {};
  const source = input as Record<string, unknown>;
  return Object.fromEntries(
    OVERLAY_BLOCKS.map((key) => [key, source[key] === true]),
  ) as OverlayBlocks;
}

/** Saves the user's overlay; the token is created once and kept on later saves. */
export async function saveOverlayConfig(
  userId: string,
  input: OverlayConfigInput,
) {
  const data = {
    characterId: input.characterId,
    style: input.style,
    color: input.color,
    blocks: sanitizeBlocks(input.blocks),
  };
  return prisma.overlayConfig.upsert({
    where: { userId },
    create: { userId, token: newOverlayToken(), ...data },
    update: data,
    select: {
      token: true,
      characterId: true,
      style: true,
      color: true,
      blocks: true,
    },
  });
}

/**
 * Replaces the token; the old OBS link stops working. Null when the user has
 * no overlay saved yet.
 */
export async function regenerateOverlayToken(
  userId: string,
): Promise<{ token: string } | null> {
  const token = newOverlayToken();
  const { count } = await prisma.overlayConfig.updateMany({
    where: { userId },
    data: { token },
  });
  return count > 0 ? { token } : null;
}
