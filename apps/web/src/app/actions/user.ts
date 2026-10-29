"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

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

  // 2. Fetch verification attempts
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

  // 2. Perform transactional deletion of all related resources
  await prisma.$transaction(async (tx) => {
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

    // E. Find characters owned by this user
    const userCharacters = await tx.character.findMany({
      where: { userId },
      select: { id: true },
    });
    const charIds = userCharacters.map((c) => c.id);

    if (charIds.length > 0) {
      // F. Delete all profit entries and daily experience records for these characters
      await tx.profitEntry.deleteMany({
        where: { characterId: { in: charIds } },
      });
      await tx.dailyExperience.deleteMany({
        where: { characterId: { in: charIds } },
      });
    }

    // G. Delete character verification logs for this email
    await tx.verifyCharacter.deleteMany({ where: { userId: email } });

    // H. Delete the characters themselves
    await tx.character.deleteMany({ where: { userId } });

    // I. Finally, delete the User record
    await tx.user.delete({ where: { id: userId } });
  });

  return { success: true };
}
