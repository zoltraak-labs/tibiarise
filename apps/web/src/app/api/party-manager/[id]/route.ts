import { revalidatePath, revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  requirePartyMembership,
  requirePartyOwner,
} from "@/domains/party-tracking/authenticated-party";
import {
  partyUpdateData,
  updatePartySchema,
} from "@/domains/party-tracking/party-input";
import { prisma } from "@/lib/db";
import { serializeBigInt } from "@/lib/serialize";
import { withAvatarPhoto } from "@/services/character-images/avatar-photo";
import { getMemberFrameTiers } from "@/services/party/get-member-frame-tiers";
import {
  PARTY_MEMBER_VIEW_SELECT,
  PARTY_VIEW_SELECT,
  viewerIsOwner,
} from "@/services/party/party-view";

// GET - Get a single party
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const access = await requirePartyMembership(id);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status },
      );
    }

    const party = await prisma.party.findUnique({
      where: { id },
      select: {
        ...PARTY_VIEW_SELECT,
        members: { select: PARTY_MEMBER_VIEW_SELECT },
      },
    });

    if (!party) {
      return NextResponse.json({ error: "Party not found" }, { status: 404 });
    }

    const tiers = await getMemberFrameTiers(
      party.members.map((member) => member.character.name),
    );
    const members = party.members.map((member) => ({
      ...member,
      character: withAvatarPhoto(member.character),
      frameTier: tiers.get(member.character.name) ?? "none",
    }));

    return NextResponse.json(
      serializeBigInt({
        ...party,
        viewerIsOwner: viewerIsOwner(party, access.userId),
        members,
      }),
    );
  } catch (error) {
    console.error("Error fetching party:", error);
    return NextResponse.json(
      { error: "Failed to fetch party" },
      { status: 500 },
    );
  }
}

// PATCH - Update a party
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const access = await requirePartyOwner(id);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status },
      );
    }

    const body = await request.json().catch(() => undefined);
    const updateData = updatePartySchema.parse(body);

    // Same schema and field whitelist as the updateParty server action.
    // Deletion has its own route, so isActive is not writable here.
    const party = await prisma.party.update({
      where: { id },
      data: partyUpdateData(updateData),
      select: PARTY_VIEW_SELECT,
    });

    revalidatePath("/dashboard/party");
    revalidateTag("public-party", { expire: 0 });
    return NextResponse.json(serializeBigInt(party));
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.issues },
        { status: 400 },
      );
    }
    console.error("Error updating party:", error);
    return NextResponse.json(
      { error: "Failed to update party" },
      { status: 500 },
    );
  }
}

// DELETE - Remove a party
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const access = await requirePartyOwner(id);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status },
      );
    }

    // Soft delete, the same as the deleteParty server action: hunt history
    // is kept and every access check treats an inactive party as gone.
    await prisma.party.update({
      where: { id },
      data: { isActive: false },
    });

    revalidatePath("/dashboard/party");
    revalidateTag("public-party", { expire: 0 });
    return NextResponse.json({ message: "Party deleted" });
  } catch (error) {
    console.error("Error deleting party:", error);
    return NextResponse.json(
      { error: "Failed to delete party" },
      { status: 500 },
    );
  }
}
