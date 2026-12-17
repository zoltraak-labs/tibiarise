"use server";

import type { Prisma } from "@tibiarise/database";
import { tibiaDataEndpoint } from "@tibiarise/shared";
import { revalidatePath, updateTag } from "next/cache";
import type { z } from "zod";
import {
  currentPartyUser,
  requirePartyMembership,
  requirePartyOwner,
} from "@/domains/party-tracking/authenticated-party";
import {
  createDropSchema,
  createPartySchema,
  dropCreateData,
  dropUpdateData,
  partyUpdateData,
  updateDropSchema,
  updatePartySchema,
} from "@/domains/party-tracking/party-input";
import {
  newInviteCode,
  resolvePartyInvite,
} from "@/domains/party-tracking/party-invite";
import {
  type AddHuntSessionInput,
  HuntSessionValidationError,
  persistHuntSession,
} from "@/domains/party-tracking/persist-hunt-session";
import { allocatePublicPartySlug } from "@/domains/party-tracking/public-party-slug";
import { trackServer } from "@/lib/analytics-server";
import { prisma } from "@/lib/db";
import { signInviteToken } from "@/lib/jwt";
import { serializeBigInt } from "@/lib/serialize";
import {
  partyAccessFailure as denied,
  partyActionFailure as failure,
  type PartyActionResult,
  partyActionOk as succeed,
} from "./party-action-result";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v4";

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
    where: {
      partyId: drop.partyId,
      userId: access.userId,
      party: { isActive: true },
    },
    select: { id: true },
  });
  if (!membership) return failure("FORBIDDEN");

  return succeed(drop);
}

// ─── Party CRUD ─────────────────────────────────────────────────────────────

export async function createParty(
  input: z.input<typeof createPartySchema>,
): Promise<PartyActionResult<unknown>> {
  const access = await currentPartyUser();
  if (!access.allowed) return denied(access);

  const parsed = createPartySchema.safeParse(input);
  if (!parsed.success) return failure("VALIDATION_ERROR");
  const data = parsed.data;

  // The leader joins with one of their own characters, like acceptInvite.
  const character = await prisma.character.findUnique({
    where: { id: data.characterId },
    select: { userId: true },
  });
  if (!character || character.userId !== access.userId) {
    return failure("FORBIDDEN");
  }

  const party = await prisma.party.create({
    data: {
      name: data.name,
      description: data.description || undefined,
      createdBy: access.userId,
      members: {
        create: {
          userId: access.userId,
          characterId: data.characterId,
          isLeader: true,
        },
      },
    },
    select: { id: true, name: true, description: true, createdAt: true },
  });

  revalidatePath("/dashboard/party");
  return succeed(serializeBigInt(party));
}

export async function updateParty(
  partyId: string,
  input: z.input<typeof updatePartySchema>,
): Promise<PartyActionResult<unknown>> {
  const access = await requirePartyOwner(partyId);
  if (!access.allowed) return denied(access);

  const parsed = updatePartySchema.safeParse(input);
  if (!parsed.success) return failure("VALIDATION_ERROR");

  // Renaming deliberately leaves the slug alone: it is the party's public URL,
  // and a rename should not break links that are already out there.
  const updated = await prisma.party.update({
    where: { id: partyId },
    data: partyUpdateData(parsed.data),
    select: {
      id: true,
      name: true,
      description: true,
      maxMembers: true,
      updatedAt: true,
    },
  });

  revalidatePath("/dashboard/party");
  updateTag("public-party");
  return succeed(serializeBigInt(updated));
}

export async function deleteParty(
  partyId: string,
): Promise<PartyActionResult<{ success: true }>> {
  const access = await requirePartyOwner(partyId);
  if (!access.allowed) return denied(access);

  // Parties are soft-deleted, here and in DELETE /api/party-manager/[id]:
  // every access check treats an inactive party as gone.
  await prisma.party.update({
    where: { id: partyId },
    data: { isActive: false },
  });

  revalidatePath("/dashboard/party");
  updateTag("public-party");
  return succeed({ success: true as const });
}

// ─── Invite Flow ────────────────────────────────────────────────────────────

export async function getInviteLink(
  partyId: string,
): Promise<PartyActionResult<{ inviteCode: string }>> {
  const access = await requirePartyOwner(partyId);
  if (!access.allowed) return denied(access);

  const party = await prisma.party.findUnique({
    where: { id: partyId },
    select: { inviteCode: true },
  });
  if (!party) return failure("NOT_FOUND");

  const token = await signInviteToken(partyId, party.inviteCode);
  return succeed({ inviteCode: token });
}

class PartyFullError extends Error {}
class AlreadyMemberError extends Error {}

export async function acceptInvite(
  inviteCode: string,
  characterId: string,
): Promise<PartyActionResult<{ id: string; name: string }>> {
  const access = await currentPartyUser();
  if (!access.allowed) return denied(access);

  if (typeof inviteCode !== "string" || typeof characterId !== "string") {
    return failure("VALIDATION_ERROR");
  }

  const partyId = await resolvePartyInvite(inviteCode);
  if (!partyId) return failure("INVALID_INVITE");

  // Check character belongs to user
  const character = await prisma.character.findUnique({
    where: { id: characterId },
    select: { userId: true },
  });
  if (!character || character.userId !== access.userId) {
    return failure("FORBIDDEN");
  }

  try {
    const party = await prisma.$transaction(async (tx) => {
      // Locking the party row serialises concurrent joins, so the member
      // count read below is still true when the insert lands.
      await tx.$queryRaw`SELECT 1 FROM "Party" WHERE "id" = ${partyId} FOR UPDATE`;

      const current = await tx.party.findUnique({
        where: { id: partyId },
        select: {
          id: true,
          name: true,
          isActive: true,
          maxMembers: true,
          members: { select: { userId: true, characterId: true } },
        },
      });
      if (!current?.isActive) return null;

      if (
        current.members.some(
          (member) =>
            member.userId === access.userId ||
            member.characterId === characterId,
        )
      ) {
        throw new AlreadyMemberError();
      }
      if (current.members.length >= current.maxMembers) {
        throw new PartyFullError();
      }

      await tx.partyMember.create({
        data: {
          partyId: current.id,
          userId: access.userId,
          characterId,
          isLeader: false,
        },
      });
      return {
        id: current.id,
        name: current.name,
        memberCount: current.members.length + 1,
      };
    });
    if (!party) return failure("NOT_FOUND");

    trackServer(access.userId, "party_joined", {
      surface: "dashboard",
      member_count: party.memberCount,
    });
    revalidatePath("/dashboard/party");
    return succeed({ id: party.id, name: party.name });
  } catch (error) {
    // The unique indexes on PartyMember back the check above.
    if (
      error instanceof AlreadyMemberError ||
      isUniqueConstraintViolation(error)
    ) {
      return failure("ALREADY_MEMBER");
    }
    if (error instanceof PartyFullError) return failure("PARTY_FULL");
    throw error;
  }
}

export async function removeMember(
  partyId: string,
  memberId: string,
): Promise<PartyActionResult<{ success: true }>> {
  const access = await requirePartyOwner(partyId);
  if (!access.allowed) return denied(access);
  if (typeof memberId !== "string") return failure("VALIDATION_ERROR");

  // The owner's own membership holds the party together.
  const removed = await prisma.$transaction(async (tx) => {
    // deleteMany keeps a stale member id from raising P2025, which would
    // surface as a 500 rather than a missing row.
    const result = await tx.partyMember.deleteMany({
      where: { id: memberId, partyId, userId: { not: access.userId } },
    });
    if (result.count > 0) {
      // Rotating the code revokes every invite link signed before, so the
      // removed member cannot come back with the link they joined with.
      await tx.party.update({
        where: { id: partyId },
        data: { inviteCode: newInviteCode() },
      });
    }
    return result.count;
  });
  if (removed === 0) return failure("NOT_FOUND");

  revalidatePath("/dashboard/party");
  updateTag("public-party");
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
    select: {
      character: { select: { id: true, name: true, formerNames: true } },
    },
  });

  try {
    const session = await persistHuntSession(
      (args) => prisma.huntSession.create(args),
      partyId,
      members.map((member) => ({
        characterId: member.character.id,
        name: member.character.name,
        formerNames: member.character.formerNames,
      })),
      data,
    );

    // Merge session player mappings into the party so future sessions automatically recognize them
    const sessionObj = session as { playerMappings?: unknown } | null;
    if (
      sessionObj?.playerMappings &&
      typeof sessionObj.playerMappings === "object" &&
      !Array.isArray(sessionObj.playerMappings) &&
      Object.keys(sessionObj.playerMappings).length > 0
    ) {
      const party = await prisma.party.findUnique({
        where: { id: partyId },
        select: { playerMappings: true },
      });
      const currentPartyMappings =
        party?.playerMappings &&
        typeof party.playerMappings === "object" &&
        !Array.isArray(party.playerMappings)
          ? (party.playerMappings as Record<string, unknown>)
          : {};
      const newSessionMappings = sessionObj.playerMappings as Record<
        string,
        unknown
      >;
      await prisma.party.update({
        where: { id: partyId },
        data: {
          playerMappings: {
            ...currentPartyMappings,
            ...newSessionMappings,
          } as Prisma.InputJsonValue,
        },
      });
    }

    trackServer(access.userId, "hunt_logged", {
      surface: "dashboard",
      source: "site",
      context: "party",
    });
    revalidatePath(`/dashboard/party/${partyId}`);
    return succeed(serializeBigInt(session));
  } catch (error) {
    // Session input and player mappings come from the client, so a bad one is
    // invalid input and not a server fault. Anything else keeps throwing.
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
    where: {
      partyId: session.partyId,
      userId: access.userId,
      party: { isActive: true },
    },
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
  data: z.input<typeof createDropSchema>,
): Promise<PartyActionResult<unknown>> {
  const access = await requirePartyMembership(partyId);
  if (!access.allowed) return denied(access);

  const parsed = createDropSchema.safeParse(data);
  if (!parsed.success) return failure("VALIDATION_ERROR");

  const drop = await prisma.partyDrop.create({
    data: dropCreateData(partyId, parsed.data),
  });

  trackServer(access.userId, "party_drop_added", {
    surface: "dashboard",
    currency: drop.currency,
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
  data: z.input<typeof updateDropSchema>,
): Promise<PartyActionResult<unknown>> {
  const drop = await findDropForMember(dropId);
  if (!drop.ok) return drop;

  // Never spread the client payload into Prisma: the strict schema rejects
  // unknown keys (partyId, relation writes) and dropUpdateData copies only
  // the whitelisted fields.
  const parsed = updateDropSchema.safeParse(data);
  if (!parsed.success) return failure("VALIDATION_ERROR");

  const updated = await prisma.partyDrop.update({
    where: { id: dropId },
    data: dropUpdateData(parsed.data),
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
    where: { id: partyId, createdBy: access.userId, isActive: true },
    select: { id: true, name: true, slug: true, isPublic: true },
  });
  if (!party) return failure("FORBIDDEN");

  const newIsPublic = !party.isPublic;

  for (let attempt = 1; attempt <= SLUG_ALLOCATION_ATTEMPTS; attempt++) {
    const slug = newIsPublic ? await nextPublicSlug(party) : party.slug;

    try {
      const updated = await prisma.party.update({
        where: { id: partyId },
        data: { isPublic: newIsPublic, slug },
        select: { id: true, isPublic: true, slug: true },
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
    select: { id: true, publicView: true },
  });

  revalidatePath(`/dashboard/party/${partyId}`);
  updateTag("public-party");
  return succeed(serializeBigInt(updated));
}

export async function syncPartyMembersRenames(
  partyId: string,
): Promise<PartyActionResult<{ updatedCount: number }>> {
  const access = await requirePartyMembership(partyId);
  if (!access.allowed) return denied(access);

  const members = await prisma.partyMember.findMany({
    where: { partyId },
    select: {
      characterId: true,
      character: { select: { id: true, name: true, formerNames: true } },
    },
  });

  let updatedCount = 0;
  for (const m of members) {
    try {
      const res = await fetch(
        tibiaDataEndpoint.character(m.character.name, TIBIA_DATA_API_URL),
        { next: { revalidate: 300 } },
      );
      if (!res.ok) continue;
      const json = await res.json();
      const live = json?.character?.character;
      if (!live) continue;

      const liveFormer: string[] = live.former_names ?? [];
      const allNames = new Set(
        [
          m.character.name,
          live.name,
          ...(m.character.formerNames ?? []),
          ...liveFormer,
        ].filter(Boolean),
      );
      allNames.delete(live.name);
      const newFormerNames = [...allNames];

      if (
        newFormerNames.length !== (m.character.formerNames ?? []).length ||
        live.name !== m.character.name
      ) {
        await prisma.character.update({
          where: { id: m.character.id },
          data: {
            name: live.name,
            formerNames: newFormerNames,
          },
        });
        updatedCount++;
      }
    } catch {
      // Continue next member on error
    }
  }

  revalidatePath(`/dashboard/party/${partyId}`);
  return succeed({ updatedCount });
}
