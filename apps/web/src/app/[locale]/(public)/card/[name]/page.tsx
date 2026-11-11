import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { nameFromRiseCardSlug, riseCardSlug } from "@/domains/rise-card";
import { buildLocalizedMetadata, SITE_URL } from "@/lib/seo";
import { getRiseCard } from "@/services/rise-card/get-rise-card";
import RiseCardView from "@/views/rise-card";

interface RiseCardPageProps {
  params: Promise<{ locale: string; name: string }>;
}

// Character data changes once a day at server save; an hour keeps crawler
// passes from regenerating every page.
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: RiseCardPageProps): Promise<Metadata> {
  const { locale, name } = await params;
  const t = await getTranslations({ locale, namespace: "RiseCardPage.meta" });
  const bundle = await getRiseCard(nameFromRiseCardSlug(name));
  const characterName = bundle?.card.name ?? nameFromRiseCardSlug(name);

  return buildLocalizedMetadata({
    locale,
    path: `/card/${riseCardSlug(characterName)}`,
    title: t("title", { name: characterName }),
    description: t("description", { name: characterName }),
    // A share landing page: the profile is the page worth indexing.
    index: false,
    image: bundle
      ? `/api/og/card/${riseCardSlug(bundle.card.name)}.png?locale=${locale}`
      : undefined,
  });
}

/** Origin of this request, so copied URLs work on previews and locally too. */
async function requestOrigin(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host");
  if (!host) return SITE_URL;
  const protocol =
    list.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

export default async function RiseCardPage({ params }: RiseCardPageProps) {
  const { name } = await params;
  const bundle = await getRiseCard(nameFromRiseCardSlug(name));
  if (!bundle) notFound();

  return (
    <RiseCardView
      card={bundle.card}
      recap={bundle.recap}
      origin={await requestOrigin()}
    />
  );
}
