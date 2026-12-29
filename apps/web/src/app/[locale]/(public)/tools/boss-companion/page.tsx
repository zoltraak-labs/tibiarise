import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BOSS_TIMERS_ENABLED } from "@/domains/boss-room/flag";
import { redirect } from "@/i18n/routing";
import { buildLocalizedMetadata } from "@/lib/seo";
import BossCompanionView from "@/views/tools/boss-companion";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "BossCompanionPage" });

  return buildLocalizedMetadata({
    locale,
    path: "/tools/boss-companion",
    title: t("metaTitle"),
    description: t("metaDescription"),
  });
}

export default async function BossCompanionPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  if (!BOSS_TIMERS_ENABLED) {
    redirect({ href: "/tools", locale: (await params).locale });
  }
  return <BossCompanionView />;
}
