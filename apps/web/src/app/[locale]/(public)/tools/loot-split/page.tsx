import { getTranslations } from "next-intl/server";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { buildLocalizedMetadata, SITE_URL } from "@/lib/seo";
import { getRatingSummary } from "@/services/tool-rating/get-rating-summary";
import LootSplitView from "@/views/tools/loot-split";

// Re-render hourly so the rating summary follows new votes.
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "LootSplitPage.meta" });

  return buildLocalizedMetadata({
    locale,
    path: "/tools/loot-split",
    title: t("title"),
    description: t("description"),
  });
}

export default async function LootSplitPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ratingSummary = await getRatingSummary("loot-split");
  const t = await getTranslations({ locale, namespace: "LootSplitPage" });
  const meta = await getTranslations({
    locale,
    namespace: "LootSplitPage.meta",
  });
  const general = await getTranslations({ locale, namespace: "General" });

  return (
    <>
      <LootSplitView />
      <ToolSeoContent
        intro={t("seo.intro")}
        details={t.raw("seo.details")}
        faqTitle={t("seo.faqTitle")}
        faq={t.raw("seo.faq")}
        application={{
          name: meta("title"),
          description: meta("description"),
          url: `${SITE_URL}/${locale}/tools/loot-split`,
        }}
        breadcrumb={[
          { name: general("home"), url: `${SITE_URL}/${locale}` },
          { name: general("tools"), url: `${SITE_URL}/${locale}/tools` },
          { name: t("title"), url: `${SITE_URL}/${locale}/tools/loot-split` },
        ]}
        rating={{ tool: "loot-split", summary: ratingSummary }}
        exploreToolsLabel={general("exploreAllTools")}
      />
    </>
  );
}
