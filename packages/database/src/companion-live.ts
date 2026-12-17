import type { PrismaClient } from "@prisma/client";

/**
 * Prisma behind the Party Live handlers (`@tibiarise/shared/companion-live`).
 * The site on Vercel and the always-on service in `apps/live` both use it.
 */
export function createCompanionLiveStore(
  db: Pick<PrismaClient, "companionDevice" | "partyMember">,
) {
  return {
    async savePresence(deviceId: string, character: string | null, at: Date) {
      await db.companionDevice.update({
        where: { id: deviceId },
        data: {
          presenceAt: at,
          presenceCharacter: character,
          lastSeenAt: at,
        },
      });
    },

    partyMembers(partyId: string) {
      return db.partyMember.findMany({
        where: { partyId, party: { isActive: true } },
        select: { userId: true, character: { select: { name: true } } },
        orderBy: { joinedAt: "asc" },
      });
    },

    async devicePresence(userIds: string[]) {
      const devices = await db.companionDevice.findMany({
        where: { status: "PAIRED", userId: { in: userIds } },
        select: { userId: true, presenceAt: true, presenceCharacter: true },
      });
      return devices.flatMap((device) =>
        device.userId ? [{ ...device, userId: device.userId }] : [],
      );
    },

    /** The PAIRED device behind a token hash, or null. */
    async pairedDevice(tokenHash: string) {
      const device = await db.companionDevice.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true, status: true },
      });
      if (!device || device.status !== "PAIRED" || !device.userId) return null;
      return { id: device.id, userId: device.userId };
    },
  };
}
