import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export type PartyAccessResult =
  | { allowed: true; userId: string }
  | { allowed: false; status: 401 | 403 | 404; error: string };

export async function currentPartyUser(): Promise<PartyAccessResult> {
  const session = await auth();
  if (!session?.user?.email) {
    return { allowed: false, status: 401, error: "Unauthorized" };
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  if (!user) return { allowed: false, status: 404, error: "User not found" };
  return { allowed: true, userId: user.id };
}

export async function requirePartyMembership(
  partyId: string,
): Promise<PartyAccessResult> {
  const access = await currentPartyUser();
  if (!access.allowed) return access;
  // Server actions take any JSON at runtime; a non-string id would reach
  // Prisma and surface as a 500.
  if (typeof partyId !== "string" || partyId.length === 0) {
    return { allowed: false, status: 404, error: "Party not found" };
  }

  // A deleted party is soft-deleted (isActive false): it keeps its rows but
  // nobody can act on it any more.
  const membership = await prisma.partyMember.findFirst({
    where: { partyId, userId: access.userId, party: { isActive: true } },
    select: { id: true },
  });
  if (!membership) return { allowed: false, status: 403, error: "Forbidden" };
  return access;
}

export async function requirePartyOwner(
  partyId: string,
): Promise<PartyAccessResult> {
  const access = await currentPartyUser();
  if (!access.allowed) return access;
  // Server actions take any JSON at runtime; a non-string id would reach
  // Prisma and surface as a 500.
  if (typeof partyId !== "string" || partyId.length === 0) {
    return { allowed: false, status: 404, error: "Party not found" };
  }

  const party = await prisma.party.findFirst({
    where: { id: partyId, createdBy: access.userId, isActive: true },
    select: { id: true },
  });
  if (!party) return { allowed: false, status: 403, error: "Forbidden" };
  return access;
}
