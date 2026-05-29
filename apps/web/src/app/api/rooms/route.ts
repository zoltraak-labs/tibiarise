import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

function generateInviteCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `RISE-${suffix}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { bossId, bossName, mechanics } = body as {
      bossId?: string;
      bossName: string;
      mechanics: Array<{
        name: string;
        intervalSeconds: number;
        voiceAlert: string;
        preAlertSeconds?: number;
      }>;
    };

    if (!bossName || !mechanics || !Array.isArray(mechanics)) {
      return NextResponse.json(
        { error: "Invalid request payload. 'bossName' and 'mechanics' are required." },
        { status: 400 }
      );
    }

    // Generate unique host token and invite code
    const hostToken = globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID()
      : Math.random().toString(36).substring(2) + Date.now().toString(36);

    let inviteCode = generateInviteCode();
    
    // Check collision just in case
    let attempts = 0;
    while (attempts < 5) {
      const existing = await prisma.bossRoom.findUnique({
        where: { inviteCode },
      });
      if (!existing) break;
      inviteCode = generateInviteCode();
      attempts++;
    }

    // Save to database in a transaction
    const room = await prisma.bossRoom.create({
      data: {
        inviteCode,
        bossId: bossId || null,
        bossName,
        hostToken,
        status: "IDLE",
        mechanics: {
          create: mechanics.map((m) => ({
            name: m.name,
            intervalSeconds: m.intervalSeconds,
            voiceAlert: m.voiceAlert,
            preAlertSeconds: m.preAlertSeconds ?? 5,
          })),
        },
      },
      include: {
        mechanics: true,
      },
    });

    return NextResponse.json({
      id: room.id,
      inviteCode: room.inviteCode,
      bossName: room.bossName,
      status: room.status,
      hostToken: room.hostToken,
    });
  } catch (error) {
    console.error("Error creating boss room:", error);
    return NextResponse.json(
      { error: "Failed to create boss room." },
      { status: 500 }
    );
  }
}
