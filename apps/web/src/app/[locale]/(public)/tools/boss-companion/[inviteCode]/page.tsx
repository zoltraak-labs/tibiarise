import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import BossRoomView from "@/views/tools/boss-room";

interface PageProps {
  params: Promise<{
    inviteCode: string;
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { inviteCode } = await params;
  return {
    title: `TibiaRise - Boss Room ${inviteCode}`,
    description:
      "Sala de batalha sincronizada em tempo real com alertas por voz para mecânicas de bosses.",
  };
}

export default async function BossRoomPage({ params }: PageProps) {
  const { inviteCode } = await params;

  // Pre-load the boss room to avoid loading spinners on client
  const room = await prisma.bossRoom.findUnique({
    where: { inviteCode },
    include: {
      mechanics: true,
    },
  });

  if (!room) {
    notFound();
  }

  // Serialize BigInt or Date types if needed, but here it's just String, Int, DateTime which Next.js can pass easily.
  // We serialize Date objects to strings for clean transition across RSC boundary.
  const serializedRoom = {
    ...room,
    startedAt: room.startedAt ? room.startedAt.toISOString() : null,
    pausedAt: room.pausedAt ? room.pausedAt.toISOString() : null,
    createdAt: room.createdAt.toISOString(),
    updatedAt: room.updatedAt.toISOString(),
    mechanics: room.mechanics.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
    })),
  };

  return <BossRoomView initialRoom={serializedRoom} />;
}
