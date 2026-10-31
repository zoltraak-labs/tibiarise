import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PartyPack } from "@/components/pet/party-pack";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { getPartyPack } from "@/domains/pet/party-pack";
import { prisma } from "@/lib/db";
import { buildLocalizedMetadata } from "@/lib/seo";
import { getPublicParty } from "@/services/party/get-public-party";
import {
  focusWorldRanking,
  getWorldPartyRanking,
} from "@/services/party/get-world-party-ranking";
import { PublicPartyView } from "@/views/public-party";

interface PublicPartyPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export const revalidate = 300;

export async function generateMetadata({
  params,
}: PublicPartyPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "PublicParty" });
  const data = await getPublicParty(decodeURIComponent(slug));
  const party = data?.party;

  return buildLocalizedMetadata({
    locale,
    path: `/party/${party?.slug ?? slug}`,
    title: party
      ? t("meta.title", { name: party.name })
      : `${t("notFound.title")} | TibiaRise`,
    description:
      party?.description ??
      (party ? t("drops.aboutDescription") : t("notFound.description")),
    index: data?.indexEligible ?? false,
    // The loot split card of the latest hunt; without hunts the site default stays.
    image: data?.latestSessionId
      ? `/api/og/loot/${data.latestSessionId}?locale=${locale}`
      : undefined,
  });
}

export default async function PublicPartyPage({
  params,
}: PublicPartyPageProps) {
  const { slug } = await params;
  const requestedSlug = decodeURIComponent(slug);
  const data = await getPublicParty(requestedSlug);
  if (!data) notFound();

  const world = data.party.members[0]?.character.world;
  const worldRanking =
    data.kind === "XP" && world
      ? focusWorldRanking(await getWorldPartyRanking(world), data.party.slug)
      : [];

  const pack = isRiselingsEnabled()
    ? await getPartyPack(prisma, { slug: data.party.slug }).catch(() => [])
    : [];

  return (
    <>
      <PartyPack members={pack} />
      <PublicPartyView
        slug={data.party.slug}
        initialData={data}
        worldRanking={worldRanking}
      />
    </>
  );
}
