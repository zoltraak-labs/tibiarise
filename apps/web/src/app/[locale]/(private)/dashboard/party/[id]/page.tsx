import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PartyPack } from "@/components/pet/party-pack";
import { requirePartyMembership } from "@/domains/party-tracking/authenticated-party";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { getPartyPack } from "@/domains/pet/party-pack";
import { prisma } from "@/lib/db";
import { accountTitle } from "@/services/account/account-title";
import { PartyDashboardView } from "@/views/dashboard/party-dashboard";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  // Only members see the party name in the tab, the same rule as the API.
  const access = await requirePartyMembership(id).catch(() => null);
  const party = access?.allowed
    ? await prisma.party.findUnique({ where: { id }, select: { name: true } })
    : null;
  const t = await getTranslations("Dashboard.PartyTrackerPage.panel");
  return {
    title: await accountTitle({
      text: party?.name ?? t("metaTitle"),
      parent: "parties",
    }),
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Same rule as the API: only members see the party.
  const access = isRiselingsEnabled()
    ? await requirePartyMembership(id).catch(() => null)
    : null;
  const pack = access?.allowed
    ? await getPartyPack(prisma, { id }).catch(() => [])
    : [];
  return (
    <>
      <PartyPack members={pack} />
      <PartyDashboardView />
    </>
  );
}
