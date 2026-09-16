"use server";

import { revalidatePath, updateTag } from "next/cache";
import {
  currentPartyUser,
  requirePartyMembership,
  requirePartyOwner,
} from "@/domains/party-tracking/authenticated-party";
import {
  type AddHuntSessionInput,
  HuntSessionValidationError,
  persistHuntSession,
} from "@/domains/party-tracking/persist-hunt-session";
import { allocatePublicPartySlug } from "@/domains/party-tracking/public-party-slug";
import { prisma } from "@/lib/db";
import { signInviteToken, verifyInviteToken } from "@/lib/jwt";
import { serializeBigInt } from "@/lib/serialize";
import {
  partyAccessFailure as denied,
  partyActionFailure as failure,
  type PartyActionResult,
  partyActionOk as succeed,
} from "./party-action-result";

// Every action below returns a PartyActionResult: see party-action-result.ts
// for why denials are values rather than exceptions.

// ─── Helpers ────────────────────────────────────────────────────────────────

// Two leaders publishing colliding names at the same moment both read a free
// slug and one of them loses the unique index. Retrying re-reads what the other
// just took.
const SLUG_ALLOCATION_ATTEMPTS = 3;

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function nextPublicSlug(party: {
  id: string;
  name: string;
  slug: string | null;
}) {
  // A party that has been public before keeps its URL, so links already shared
  // out there stay valid.
  if (party.slug) return Promise.resolve(party.slug);

  return allocatePublicPartySlug(
    async (base) => {
      const rows = await prisma.party.findMany({
        where: { slug: { startsWith: base } },
        select: { slug: true },
      });
      return rows.flatMap((row) => (row.slug ? [row.slug] : []));
    },
    party.name,
    party.id,
  );
}

// Drops are addressed by their own id, so the party has to be resolved from the
// row before membership can be checked.
async function findDropForMember(
  dropId: string,
): Promise<PartyActionResult<{ partyId: string; sold: boolean }>> {
  const access = await currentPartyUser();
  if (!access.allowed) return denied(access);

  const drop = await prisma.partyDrop.findUnique({
    where: { id: dropId },
    select: { partyId: true, sold: true },
  });
  if (!drop) return failure("NOT_FOUND");

  const membership = await prisma.partyMember.findFirst({
    where: { partyId: drop.partyId, userId: access.userId },
    select: { id: true },
  });
  if (!membership) return failure("FORBIDDEN");

  return succeed(drop);
}

// ─── Party CRUD ─────────────────────────────────────────────────────────────

export async function createParty(data: {
  name: string;
  description?: string;
  characterId: string;
}): Promise<PartyActionResult<unknown>> {
  const access = await currentPartyUser();
  if (!access.allowed) return denied(access);

  const party = await prisma.party.create({
    data: {
      name: data.name,
      description: data.description,
      createdBy: access.userId,
      members: {
        create: {
          userId: access.userId,
          characterId: data.characterId,
          isLeader: true,
        },
      },
    },
    include: {
      members: { include: { character: true } },
    },
  });

  revalidatePath("/dashboard/party");
  return succeed(serializeBigInt(party));
}

export async function updateParty(
  partyId: string,
  data: { name?: string; description?: string },
): Promise<PartyActionResult<unknown>> {
  const access = await requirePartyOwner(partyId);
  if (!access.allowed) return denied(access);

  // Renaming deliberately leaves the slug alone: it is the party's public URL,
  // and a rename should not break links that are already out there.
  const updated = await prisma.party.update({
    where: { id: partyId },
    data,
  });

  revalidatePath("/dashboard/party");
  return succeed(serializeBigInt(updated));
}

export async function deleteParty(
  partyId: string,
): Promise<PartyActionResult<{ success: true }>> {
  const access = await requirePartyOwner(partyId);
  if (!access.allowed) return denied(access);

  await prisma.party.update({
    where: { id: partyId },
    data: { isActive: false },
  });

  revalidatePath("/dashboard/party");
  return succeed({ success: true as const });
}

// ─── Invite Flow ────────────────────────────────────────────────────────────

export async function getInviteLink(
  partyId: string,
): Promise<PartyActionResult<{ inviteCode: string }>> {
  const access = await requirePartyOwner(partyId);
  if (!access.allowed) return denied(access);

  const token = await signInviteToken(partyId);
  return succeed({ inviteCode: token });
}

export async function acceptInvite(
  inviteCode: string,
  characterId: string,
): Promise<PartyActionResult<unknown>> {
  const access = await currentPartyUser();
  if (!access.allowed) return denied(access);

  const partyId = await verifyInviteToken(inviteCode);
  if (!partyId) return failure("INVALID_INVITE");

  const party = await prisma.party.findUnique({
    where: { id: partyId },
    include: { members: true },
  });
  if (!party?.isActive) return failure("NOT_FOUND");

  // Check character belongs to user
  const character = await prisma.character.findUnique({
    where: { id: characterId },
  });
  if (!character || character.userId !== access.userId) {
    return failure("FORBIDDEN");
  }

  // Check if user already is a member
  const alreadyMember = party.members.some((m) => m.userId === access.userId);
  if (alreadyMember) return failure("ALREADY_MEMBER");

  await prisma.partyMember.create({
    data: {
      partyId: party.id,
      userId: access.userId,
      characterId,
      isLeader: false,
    },
  });

  revalidatePath("/dashboard/party");
  return succeed(serializeBigInt(party));
}

export async function removeMember(
  partyId: string,
  memberId: string,
): Promise<PartyActionResult<{ success: true }>> {
  const access = await requirePartyOwner(partyId);
  if (!access.allowed) return denied(access);

  // deleteMany keeps a stale member id from raising P2025, which would surface
  // as a 500 rather than a missing row.
  const removed = await prisma.partyMember.deleteMany({
    where: { id: memberId, partyId },
  });
  if (removed.count === 0) return failure("NOT_FOUND");

  revalidatePath("/dashboard/party");
  return succeed({ success: true as const });
}

// ─── Hunt Sessions ──────────────────────────────────────────────────────────

export async function addHuntSession(
  partyId: string,
  data: AddHuntSessionInput,
): Promise<PartyActionResult<unknown>> {
  const access = await requirePartyMembership(partyId);
  if (!access.allowed) return denied(access);

  const members = await prisma.partyMember.findMany({
    where: { partyId },
    include: { character: true },
  });

  try {
    const session = await persistHuntSession(
      (args) => prisma.huntSession.create(args),
      partyId,
      members.map((member) => member.character.name),
      data,
    );

    revalidatePath(`/dashboard/party/${partyId}`);
    return succeed(serializeBigInt(session));
  } catch (error) {
    // Player mappings come from the client, so a bad one is invalid input and
    // not a server fault. Anything else is still a fault and keeps throwing.
    if (error instanceof HuntSessionValidationError) {
      return failure("VALIDATION_ERROR");
    }
    throw error;
  }
}

export async function deleteHuntSession(
  sessionId: string,
): Promise<PartyActionResult<{ success: true }>> {
  const access = await currentPartyUser();
  if (!access.allowed) return denied(access);

  const session = await prisma.huntSession.findUnique({
    where: { id: sessionId },
    select: { partyId: true },
  });
  if (!session) return failure("NOT_FOUND");

  const membership = await prisma.partyMember.findFirst({
    where: { partyId: session.partyId, userId: access.userId },
    select: { id: true },
  });
  if (!membership) return failure("FORBIDDEN");

  await prisma.huntSession.delete({ where: { id: sessionId } });

  revalidatePath(`/dashboard/party/${session.partyId}`);
  return succeed({ success: true as const });
}

// ─── Drops ──────────────────────────────────────────────────────────────────

export async function addDrop(
  partyId: string,
  data: {
    itemName: string;
    itemId?: number;
    quantity: number;
    value: number;
    sold?: boolean;
    source?: string;
    currency?: "GOLD" | "TIBIA_COIN";
    droppedAt?: string;
    characterName?: string;
  },
): Promise<PartyActionResult<unknown>> {
  const access = await requirePartyMembership(partyId);
  if (!access.allowed) return denied(access);

  const drop = await prisma.partyDrop.create({
    data: {
      partyId,
      itemName: data.itemName,
      itemId: data.itemId,
      quantity: data.quantity,
      value: BigInt(data.value),
      sold: data.sold || false,
      source: data.source,
      currency: data.currency || "GOLD",
      droppedAt: data.droppedAt ? new Date(data.droppedAt) : new Date(),
      characterName: data.characterName,
    },
  });

  revalidatePath(`/dashboard/party/${partyId}`);
  return succeed(serializeBigInt(drop));
}

export async function deleteDrop(
  dropId: string,
): Promise<PartyActionResult<{ success: true }>> {
  const drop = await findDropForMember(dropId);
  if (!drop.ok) return drop;

  await prisma.partyDrop.delete({ where: { id: dropId } });

  revalidatePath(`/dashboard/party/${drop.data.partyId}`);
  return succeed({ success: true as const });
}

export async function toggleDropSold(
  dropId: string,
): Promise<PartyActionResult<unknown>> {
  const drop = await findDropForMember(dropId);
  if (!drop.ok) return drop;

  const updated = await prisma.partyDrop.update({
    where: { id: dropId },
    data: { sold: !drop.data.sold },
  });

  revalidatePath(`/dashboard/party/${drop.data.partyId}`);
  return succeed(serializeBigInt(updated));
}

export async function updateDrop(
  dropId: string,
  data: {
    quantity?: number;
    value?: number;
    sold?: boolean;
    source?: string;
    currency?: "GOLD" | "TIBIA_COIN";
    droppedAt?: string;
  },
): Promise<PartyActionResult<unknown>> {
  const drop = await findDropForMember(dropId);
  if (!drop.ok) return drop;

  const updateData: Record<string, unknown> = { ...data };
  if (data.value !== undefined) {
    updateData.value = BigInt(data.value);
  }
  if (data.droppedAt) {
    updateData.droppedAt = new Date(data.droppedAt);
  }

  const updated = await prisma.partyDrop.update({
    where: { id: dropId },
    data: updateData,
  });

  revalidatePath(`/dashboard/party/${drop.data.partyId}`);
  return succeed(serializeBigInt(updated));
}

// ─── Public Profile ─────────────────────────────────────────────────────────

export async function togglePublicProfile(
  partyId: string,
): Promise<PartyActionResult<unknown>> {
  const access = await currentPartyUser();
  if (!access.allowed) return denied(access);

  const party = await prisma.party.findFirst({
    where: { id: partyId, createdBy: access.userId },
  });
  if (!party) return failure("FORBIDDEN");

  const newIsPublic = !party.isPublic;

  for (let attempt = 1; attempt <= SLUG_ALLOCATION_ATTEMPTS; attempt++) {
    const slug = newIsPublic ? await nextPublicSlug(party) : party.slug;

    try {
      const updated = await prisma.party.update({
        where: { id: partyId },
        data: { isPublic: newIsPublic, slug },
      });

      revalidatePath(`/dashboard/party/${partyId}`);
      updateTag("public-party");
      return succeed(serializeBigInt(updated));
    } catch (error) {
      const canRetry =
        newIsPublic &&
        !party.slug &&
        attempt < SLUG_ALLOCATION_ATTEMPTS &&
        isUniqueConstraintViolation(error);
      if (!canRetry) throw error;
    }
  }

  return failure("CONFLICT");
}

export async function updatePartyPublicView(
  partyId: string,
  publicView: "XP" | "PROFIT",
): Promise<PartyActionResult<unknown>> {
  if (publicView !== "XP" && publicView !== "PROFIT") {
    return failure("VALIDATION_ERROR");
  }

  const access = await requirePartyOwner(partyId);
  if (!access.allowed) return denied(access);

  const updated = await prisma.party.update({
    where: { id: partyId },
    data: { publicView },
  });

  revalidatePath(`/dashboard/party/${partyId}`);
  updateTag("public-party");
  return succeed(serializeBigInt(updated));
}
