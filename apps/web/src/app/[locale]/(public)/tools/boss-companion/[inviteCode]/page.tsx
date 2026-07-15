import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { buildLocalizedMetadata } from "@/lib/seo";
import { getSeoContractBossRoom } from "@/lib/seo-contract-fixtures";
import BossRoomView from "@/views/tools/boss-room";

interface PageProps {
  params: Promise<{
    inviteCode: string;
    locale: string;
  }>;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { inviteCode, locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "BossCompanionPage.roomMeta",
  });
  return buildLocalizedMetadata({
    locale,
    path: `/tools/boss-companion/${inviteCode}`,
    title: t("title"),
    description: t("description"),
    index: false,
  });
}

export default async function BossRoomPage({ params }: PageProps) {
  const { inviteCode } = await params;

  // Pre-load the boss room to avoid loading spinners on client
  const fixtureRoom = getSeoContractBossRoom(inviteCode);
  const room =
    fixtureRoom === undefined
      ? await prisma.bossRoom.findUnique({
          where: { inviteCode },
          include: {
            mechanics: true,
          },
        })
      : fixtureRoom;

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
