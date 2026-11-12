import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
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

// Makes the route ISR (see the character page): rendered once per name, then
// served from the CDN until revalidate.
export function generateStaticParams() {
  return [];
}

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

/**
 * Origin for the copied share URLs. Fixed per deployment rather than read from
 * request headers, which would make the page render on every request.
 */
function shareOrigin(): string {
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  if (process.env.NODE_ENV === "development") return "http://localhost:3000";
  return SITE_URL;
}

export default async function RiseCardPage({ params }: RiseCardPageProps) {
  const { locale, name } = await params;
  setRequestLocale(locale);
  const bundle = await getRiseCard(nameFromRiseCardSlug(name));
  if (!bundle) notFound();

  return (
    <RiseCardView
      card={bundle.card}
      recap={bundle.recap}
      origin={shareOrigin()}
    />
  );
}
