import { randomBytes, randomInt } from "node:crypto";
import { bearerToken, hashSecret } from "@tibiarise/shared/companion-live";
import type { prisma } from "@/lib/db";

/** Letters and digits that cannot be misread: no 0/O, 1/I/L. */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_LENGTH = 8;

export const PAIRING_TTL_MS = 10 * 60 * 1000;

/** An 8-character pairing code shown as `XXXX-XXXX`. */
export function generatePairingCode(pick: (max: number) => number = randomInt) {
  let raw = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    raw += CODE_ALPHABET[pick(CODE_ALPHABET.length)];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

/**
 * Reads a code the way people type it: any case, with or without the dash or
 * spaces. Returns the canonical `XXXX-XXXX` form, or null when it cannot be a
 * pairing code.
 */
export function normalizePairingCode(input: string): string | null {
  const raw = input.toUpperCase().replace(/[\s-]/g, "");
  if (raw.length !== CODE_LENGTH) return null;
  for (const char of raw) {
    if (!CODE_ALPHABET.includes(char)) return null;
  }
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

/** A random secret for claim secrets and device tokens. */
export function generateSecret(): string {
  return randomBytes(32).toString("base64url");
}

// Shared with the Party Live service, which must hash tokens the same way.
export { hashSecret } from "@tibiarise/shared/companion-live";

export function readBearerToken(request: Request): string | null {
  return bearerToken(request.headers.get("authorization"));
}

export type AuthenticatedDevice = { id: string; userId: string };

/** The PAIRED device behind the request's bearer token, or null. */
export async function authenticateDevice(
  request: Request,
  db: Pick<typeof prisma, "companionDevice">,
): Promise<AuthenticatedDevice | null> {
  const token = readBearerToken(request);
  if (!token) return null;

  const device = await db.companionDevice.findUnique({
    where: { tokenHash: hashSecret(token) },
    select: { id: true, userId: true, status: true },
  });
  if (!device || device.status !== "PAIRED" || !device.userId) return null;
  return { id: device.id, userId: device.userId };
}
