import { jwtVerify, SignJWT } from "jose";

function getSigningKey(): Uint8Array {
  // next-auth v5 reads AUTH_SECRET; NEXTAUTH_SECRET is the legacy name.
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error(
      "AUTH_SECRET (or NEXTAUTH_SECRET) is not set. Invite tokens cannot be signed or verified.",
    );
  }
  return new TextEncoder().encode(secret);
}

export interface InviteTokenClaims {
  partyId: string;
  /** Party.inviteCode when the token was signed. */
  inviteCode: string;
}

// The token carries the party's current inviteCode. Rotating that code (the
// owner removing a member does it) makes every link signed before it invalid,
// which a bare 24h expiry could not do.
export async function signInviteToken(
  partyId: string,
  inviteCode: string,
): Promise<string> {
  return await new SignJWT({ partyId, inviteCode })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h") // Invite links expire in 24 hours
    .sign(getSigningKey());
}

/**
 * Checks the signature and expiry only. Callers still have to compare
 * `inviteCode` with the party's current one: see resolvePartyInvite.
 */
export async function verifyInviteToken(
  token: string,
): Promise<InviteTokenClaims | null> {
  const key = getSigningKey();
  try {
    const { payload } = await jwtVerify(token, key);
    if (
      typeof payload.partyId !== "string" ||
      typeof payload.inviteCode !== "string"
    ) {
      // Tokens signed before the code was bound are no longer accepted.
      return null;
    }
    return { partyId: payload.partyId, inviteCode: payload.inviteCode };
  } catch {
    return null;
  }
}
