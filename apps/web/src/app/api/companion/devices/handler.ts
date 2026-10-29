import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/session-user";

type DevicesDependencies = {
  db: Pick<typeof prisma, "companionDevice">;
  getUserId: () => Promise<string | null>;
  now: () => number;
};

/** The signed-in user's connected companion apps. Revoked ones are hidden. */
export function createDevicesGet({ db, getUserId }: DevicesDependencies) {
  return async function GET() {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const devices = await db.companionDevice.findMany({
      where: { userId, status: "PAIRED" },
      select: { id: true, appVersion: true, lastSeenAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(
      { devices },
      { headers: { "Cache-Control": "no-store" } },
    );
  };
}

/**
 * Disconnects a device for good: its token stops working on the next request
 * and it never becomes PAIRED again.
 */
export function createDeviceDelete({
  db,
  getUserId,
  now,
}: DevicesDependencies) {
  return async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
  ) {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await params;

    const device = await db.companionDevice.findFirst({
      where: { id, userId },
      select: { status: true },
    });
    if (!device) {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (device.status !== "REVOKED") {
      await db.companionDevice.update({
        where: { id },
        data: {
          status: "REVOKED",
          revokedAt: new Date(now()),
          tokenHash: null,
        },
      });
    }
    return new NextResponse(null, { status: 204 });
  };
}

const dependencies: DevicesDependencies = {
  db: prisma,
  getUserId: getSessionUserId,
  now: Date.now,
};

export const GET = createDevicesGet(dependencies);
export const DELETE = createDeviceDelete(dependencies);
