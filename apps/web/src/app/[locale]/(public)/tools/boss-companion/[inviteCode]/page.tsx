import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { projectBossRoom } from "@/domains/boss-room";
import { BOSS_TIMERS_ENABLED } from "@/domains/boss-room/flag";
import { redirect } from "@/i18n/routing";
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
  const { inviteCode, locale } = await params;
  if (!BOSS_TIMERS_ENABLED) redirect({ href: "/tools", locale });

  // Pre-load the boss room to avoid loading spinners on client
  const fixtureRoom = getSeoContractBossRoom(inviteCode);
  const room =
    fixtureRoom === undefined
      ? await prisma.bossRoom.findUnique({
          where: { inviteCode },
          // Never load hostToken into a page that companions render.
          select: {
            id: true,
            inviteCode: true,
            version: true,
            status: true,
            startedAt: true,
            pausedAt: true,
            elapsedMs: true,
            bossName: true,
            mechanics: true,
          },
        })
      : fixtureRoom;

  if (!room) {
    notFound();
  }

  // Only the public projection crosses the RSC boundary: the props are
  // serialized into the HTML, and hostToken must never reach companions.
  const initialRoom = {
    id: room.id,
    inviteCode: room.inviteCode,
    ...projectBossRoom(room, new Date()),
  };

  return <BossRoomView initialRoom={initialRoom} />;
}
