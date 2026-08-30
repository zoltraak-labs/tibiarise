import { jwtVerify, SignJWT } from "jose";

function getSigningKey(): Uint8Array {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error(
      "NEXTAUTH_SECRET is not set. Invite tokens cannot be signed or verified.",
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signInviteToken(partyId: string): Promise<string> {
  return await new SignJWT({ partyId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h") // Invite links expire in 24 hours
    .sign(getSigningKey());
}

export async function verifyInviteToken(token: string): Promise<string | null> {
  const key = getSigningKey();
  try {
    const { payload } = await jwtVerify(token, key);
    return payload.partyId as string;
  } catch {
    return null;
  }
}
