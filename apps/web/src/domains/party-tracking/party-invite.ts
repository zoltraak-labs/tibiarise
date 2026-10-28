import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { verifyInviteToken } from "@/lib/jwt";

/**
 * Resolves an invite link to the party it opens, or null when the token is
 * forged, expired, signed for an older inviteCode, or the party was deleted.
 */
export async function resolvePartyInvite(
  token: string,
): Promise<string | null> {
  const claims = await verifyInviteToken(token).catch(() => null);
  if (!claims) return null;

  const party = await prisma.party.findFirst({
    where: {
      id: claims.partyId,
      inviteCode: claims.inviteCode,
      isActive: true,
    },
    select: { id: true },
  });
  return party?.id ?? null;
}

/** A fresh Party.inviteCode. Storing it revokes every link signed before. */
export function newInviteCode(): string {
  return randomUUID();
}
