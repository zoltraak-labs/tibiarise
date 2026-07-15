import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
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

export default function BossCompanionPage() {
  return <BossCompanionView />;
}
