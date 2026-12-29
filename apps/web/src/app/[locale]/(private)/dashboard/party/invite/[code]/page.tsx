import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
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
      members: {
        select: {
          id: true,
          user: { select: { email: true } },
          character: { select: { name: true } },
        },
      },
      isActive: true,
    },
  });

  if (!party) notFound();

  const email = (await auth())?.user?.email;
  const mine = email
    ? party.members.find((member) => member.user?.email === email)
    : undefined;

  // Only the count and the viewer's own character leave the server.
  return (
    <PartyInviteView
      inviteCode={code}
      party={{
        id: party.id,
        name: party.name,
        description: party.description,
        memberCount: party.members.length,
      }}
      joinedAs={mine?.character.name ?? null}
    />
  );
}
