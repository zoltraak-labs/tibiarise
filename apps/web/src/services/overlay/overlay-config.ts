import { randomBytes } from "node:crypto";
import type { CharacterEventType } from "@prisma/client";
import {
  buildLastHunt,
  type LastHunt,
  MAX_OVERLAYS,
  type OverlayColor,
  type OverlayLayout,
  type OverlayStyle,
  parseColor,
  parseLook,
} from "@/domains/overlay";
import { prisma } from "@/lib/db";

export type OverlayConfigInput = {
  name: string;
  characterId: string;
  style: OverlayStyle;
  color: OverlayColor;
  opacity: number;
  blocks: OverlayLayout;
  alertsEnabled: boolean;
  alertTypes: CharacterEventType[];
  chatCommands: boolean;
};

const SELECT = {
  id: true,
  name: true,
  token: true,
  characterId: true,
  style: true,
  color: true,
  opacity: true,
  blocks: true,
  alertsEnabled: true,
  alertTypes: true,
  chatCommands: true,
  lastSeenAt: true,
} as const;

type Row = {
  id: string;
  name: string;
  token: string;
  characterId: string;
  style: string;
  color: string;
  opacity: number;
  blocks: unknown;
  alertsEnabled: boolean;
  alertTypes: CharacterEventType[];
  chatCommands: boolean;
  lastSeenAt: Date | null;
};

/** A stored overlay with its loose columns read into the studio's types. */
export function toOverlay(row: Row) {
  return {
    ...row,
    ...parseLook(row.style, row.blocks),
    color: parseColor(row.color),
  };
}

export type SavedOverlay = ReturnType<typeof toOverlay>;

/** Random secret that goes in the OBS browser-source URL. */
export function newOverlayToken(): string {
  return randomBytes(24).toString("base64url");
}

export async function listOverlays(userId: string): Promise<SavedOverlay[]> {
  const rows = await prisma.overlayConfig.findMany({
    where: { userId },
    select: SELECT,
    orderBy: { createdAt: "asc" },
  });
  return rows.map(toOverlay);
}

/** Null when the account already has the most overlays it can keep. */
export async function createOverlay(
  userId: string,
  input: OverlayConfigInput,
): Promise<SavedOverlay | null> {
  const count = await prisma.overlayConfig.count({ where: { userId } });
  if (count >= MAX_OVERLAYS) return null;
  const row = await prisma.overlayConfig.create({
    data: { userId, token: newOverlayToken(), ...input },
    select: SELECT,
  });
  return toOverlay(row);
}

/** The token is kept, so the OBS link keeps working. Null when not the user's. */
export async function updateOverlay(
  userId: string,
  id: string,
  input: OverlayConfigInput,
): Promise<SavedOverlay | null> {
  const { count } = await prisma.overlayConfig.updateMany({
    where: { id, userId },
    data: input,
  });
  if (count === 0) return null;
  const row = await prisma.overlayConfig.findUniqueOrThrow({
    where: { id },
    select: SELECT,
  });
  return toOverlay(row);
}

export async function deleteOverlay(userId: string, id: string) {
  const { count } = await prisma.overlayConfig.deleteMany({
    where: { id, userId },
  });
  return count > 0;
}

/** Replaces the token; the old OBS link stops working. */
export async function regenerateOverlayToken(
  userId: string,
  id: string,
): Promise<{ token: string } | null> {
  const token = newOverlayToken();
  const { count } = await prisma.overlayConfig.updateMany({
    where: { id, userId },
    data: { token },
  });
  return count > 0 ? { token } : null;
}

/** Queues a test alert the OBS overlay shows on its next poll. */
export async function fireTestAlert(
  userId: string,
  id: string,
  type: CharacterEventType,
) {
  const { count } = await prisma.overlayConfig.updateMany({
    where: { id, userId },
    data: { testAlertAt: new Date(), testAlertType: type },
  });
  return count > 0;
}

/** The character's latest saved Hunt Analyser session, if it is recent. */
export async function getLastHunt(
  characterId: string,
  now = Date.now(),
): Promise<LastHunt | null> {
  const entry = await prisma.profitEntry.findFirst({
    where: { characterId },
    orderBy: { createdAt: "desc" },
    select: {
      huntName: true,
      huntDuration: true,
      xpGained: true,
      netProfit: true,
      createdAt: true,
    },
  });
  return buildLastHunt(entry, now);
}
