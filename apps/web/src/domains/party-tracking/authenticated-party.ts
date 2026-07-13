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

  const membership = await prisma.partyMember.findFirst({
    where: { partyId, userId: access.userId },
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

  const party = await prisma.party.findFirst({
    where: { id: partyId, createdBy: access.userId },
    select: { id: true },
  });
  if (!party) return { allowed: false, status: 403, error: "Forbidden" };
  return access;
}
