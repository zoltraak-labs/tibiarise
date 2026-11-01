import type { Prisma } from "@tibiarise/database";

/**
 * Domain event: a character of this user was just verified. The user's egg,
 * if chosen and not yet hatched, hatches now. Without an egg nothing happens;
 * the dashboard offers one later and it hatches when picked.
 */
export async function hatchPetOnVerification(
  tx: Pick<Prisma.TransactionClient, "pet">,
  userId: string,
  at: Date = new Date(),
): Promise<{ hatched: boolean }> {
  const result = await tx.pet.updateMany({
    where: { userId, hatchedAt: null },
    data: { hatchedAt: at, lastStageSeen: "baby" },
  });
  return { hatched: result.count > 0 };
}
