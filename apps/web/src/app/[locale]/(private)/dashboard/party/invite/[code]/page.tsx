import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { resolvePartyInvite } from "@/domains/party-tracking/party-invite";
import { prisma } from "@/lib/db";
import { accountTitle } from "@/services/account/account-title";
import { PartyInviteView } from "@/views/dashboard/party-invite";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const partyId = await resolvePartyInvite(code).catch(() => null);
  const party = partyId
    ? await prisma.party.findUnique({
        where: { id: partyId },
        select: { name: true },
      })
    : null;
  const t = await getTranslations("Dashboard.PartyTrackerPage.invite");
  return {
    title: await accountTitle({
      text: party ? t("joinTitle", { partyName: party.name }) : t("title"),
      parent: "parties",
    }),
  };
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  // A revoked, expired or forged link, or a deleted party, is a 404.
  const partyId = await resolvePartyInvite(code).catch(() => null);
  if (!partyId) notFound();

  const party = await prisma.party.findUnique({
    where: { id: partyId },
    select: {
      id: true,
      name: true,
      description: true,
      members: { select: { id: true } },
      isActive: true,
    },
  });

  if (!party) notFound();

  return <PartyInviteView inviteCode={code} party={party} />;
}
