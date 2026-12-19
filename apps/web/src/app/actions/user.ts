"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { revalidateCharacters } from "@/services/character/character-cache";
import {
  clearOwnerData,
  clearPreviousOwnerData,
  deleteStoredImages,
} from "@/services/character-ownership/clear-owner-data";

export async function toggleShowProfitOnHome(currentState: boolean) {
  const session = await auth();

  if (!session?.user?.email) {
    throw new Error("Unauthorized");
  }

  const newState = !currentState;

  await prisma.user.update({
    where: {
      email: session.user.email,
    },
    data: {
      showProfitOnHome: newState,
    },
  });

  revalidatePath("/");
  return newState;
}

export async function getUserSettings() {
  const session = await auth();

  if (!session?.user?.email) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: {
      email: session.user.email,
    },
    select: {
      showProfitOnHome: true,
      profileFrame: true,
    },
  });

  return user;
}

export async function exportUserDataAction() {
  const session = await auth();

  if (!session?.user?.email) {
    throw new Error("Unauthorized");
  }

  const email = session.user.email;

  // 1. Fetch user profile and settings with deep relationships
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      characters: {
        include: {
          profitHistory: true,
          dailyExperience: true,
        },
      },
      partyMembership: {
        include: {
          party: true,
        },
      },
      createdParties: {
        include: {
          drops: true,
          huntSessions: true,
        },
      },
    },
  });

  if (!user) {
    throw new Error("User not found");
  }

  // 2. Fetch verification attempts (VerifyCharacter.userId holds the email)
  const verifications = await prisma.verifyCharacter.findMany({
    where: { userId: email },
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      showProfitOnHome: user.showProfitOnHome,
    },
    characters: user.characters.map((c) => ({
      name: c.name,
      world: c.world,
      level: c.level,
      experience: c.experience.toString(), // Convert BigInt to string for JSON serialization
      streak: c.streak,
      verified: c.verified,
      verifiedAt: c.verifiedAt,
      vocation: c.vocation,
      profitHistory: c.profitHistory.map((p) => ({
        huntName: p.huntName,
        huntDate: p.huntDate,
        profit: p.profit.toString(),
        preyCardsUsed: p.preyCardsUsed,
        boostsValue: p.boostsValue,
        tibiaCoinValue: p.tibiaCoinValue.toString(),
        netProfit: p.netProfit.toString(),
        huntDuration: p.huntDuration,
        xpGained: p.xpGained?.toString() ?? null,
        createdAt: p.createdAt,
      })),
      dailyExperience: c.dailyExperience.map((d) => ({
        value: d.value.toString(),
        level: d.level,
        date: d.date,
        xpGained: d.xpGained.toString(),
        world: d.world,
        createdAt: d.createdAt,
      })),
    })),
    partyMemberships: user.partyMembership.map((m) => ({
      partyName: m.party.name,
      joinedAt: m.joinedAt,
      isLeader: m.isLeader,
    })),
    createdParties: user.createdParties.map((p) => ({
      name: p.name,
      description: p.description,
      inviteCode: p.inviteCode,
      isActive: p.isActive,
      maxMembers: p.maxMembers,
      createdAt: p.createdAt,
      drops: p.drops.map((d) => ({
        itemName: d.itemName,
        quantity: d.quantity,
        value: d.value.toString(),
        source: d.source,
        sold: d.sold,
        droppedAt: d.droppedAt,
      })),
      huntSessions: p.huntSessions.map((h) => ({
        huntName: h.huntName,
        huntDate: h.huntDate,
        duration: h.duration,
        loot: h.loot.toString(),
        supplies: h.supplies.toString(),
        balance: h.balance.toString(),
        createdAt: h.createdAt,
      })),
    })),
    verifications: verifications.map((v) => ({
      characterName: v.characterName,
      createdAt: v.createdAt,
      expiresAt: v.expiresAt,
    })),
  };
}

export async function deleteUserAccountAction() {
  const session = await auth();

  if (!session?.user?.email) {
    throw new Error("Unauthorized");
  }

  const email = session.user.email;

  // 1. Fetch user from DB first to get their ID
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (!user) {
    throw new Error("User not found");
  }

  const userId = user.id;

  // 2. Delete the user's own data and unlink their characters. Characters are
  // public, cron-scraped Tibia data with experience history that other
  // visitors still read, so they stay, just without an owner.
  // Characters whose cached profile changes: theirs, and the ones they sold.
  const affectedCharacterIds = (
    await prisma.character.findMany({
      where: {
        OR: [
          { userId },
          { previousOwnerId: userId },
          { lapsedOwnerId: userId },
        ],
      },
      select: { id: true },
    })
  ).map((character) => character.id);
  const blobKeys = await prisma.$transaction(async (tx) => {
    // A. Find all parties created by this user
    const userParties = await tx.party.findMany({
      where: { createdBy: userId },
      select: { id: true },
    });
    const partyIds = userParties.map((p) => p.id);

    if (partyIds.length > 0) {
      // B. Delete all drops, sessions and members linked to those parties
      await tx.partyDrop.deleteMany({ where: { partyId: { in: partyIds } } });
      await tx.huntSession.deleteMany({ where: { partyId: { in: partyIds } } });
      await tx.partyMember.deleteMany({ where: { partyId: { in: partyIds } } });

      // C. Delete the parties themselves
      await tx.party.deleteMany({ where: { id: { in: partyIds } } });
    }

    // D. Delete user's membership in any other parties
    await tx.partyMember.deleteMany({ where: { userId } });

    // E. Photos, profit entries, overlays and remaining memberships of the
    // user's characters
    const userCharacters = await tx.character.findMany({
      where: { userId },
      select: { id: true },
    });
    const keys = await clearOwnerData(
      tx,
      userCharacters.map((c) => c.id),
    );

    // F. Unlink the characters; the next verification starts clean
    await tx.character.updateMany({
      where: { userId },
      data: {
        userId: null,
        verified: false,
        verifiedAt: null,
        lastTradedFlag: null,
        verificationAccountCreated: null,
        lapsedOwnerId: null,
        previousOwnerId: null,
      },
    });
    // Characters this user sold keep what they attached until the buyer
    // clears it. The account is going, so that data goes now: all of it on
    // characters nobody claimed yet, only theirs on claimed ones.
    const lapsed = await tx.character.findMany({
      where: { lapsedOwnerId: userId },
      select: { id: true },
    });
    keys.push(
      ...(await clearOwnerData(
        tx,
        lapsed.map((c) => c.id),
      )),
    );
    await tx.character.updateMany({
      where: { lapsedOwnerId: userId },
      data: { lapsedOwnerId: null },
    });
    const sold = await tx.character.findMany({
      where: { previousOwnerId: userId },
      select: { id: true, userId: true, verifiedAt: true },
    });
    for (const character of sold) {
      keys.push(...(await clearPreviousOwnerData(tx, character)));
    }

    // G. Delete character verification codes (VerifyCharacter.userId holds
    // the email)
    await tx.verifyCharacter.deleteMany({ where: { userId: email } });

    // H. The overlay config cascades with the user; delete it explicitly
    // anyway so the public OBS link dies even if that changes.
    await tx.overlayConfig.deleteMany({ where: { userId } });

    // I. Finally, delete the User record
    await tx.user.delete({ where: { id: userId } });
    return keys;
  });

  // Files go only after the commit, so a rollback keeps them.
  await deleteStoredImages(blobKeys);
  await revalidateCharacters(affectedCharacterIds);

  return { success: true };
}
