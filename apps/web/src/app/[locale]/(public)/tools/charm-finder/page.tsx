import { getTranslations } from "next-intl/server";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { buildLocalizedMetadata, SITE_URL } from "@/lib/seo";
import { getRatingSummary } from "@/services/tool-rating/get-rating-summary";
import CharmFinderView from "@/views/tools/charm-finder";

// Re-render hourly so the rating summary follows new votes.
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "CharmFinderPage.meta",
  });

  return buildLocalizedMetadata({
    locale,
    path: "/tools/charm-finder",
    title: t("title"),
    description: t("description"),
  });
}

export default async function CharmFinderPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ratingSummary = await getRatingSummary("charm-finder");
  const tools = await getTranslations({ locale, namespace: "ToolsPage" });
  const t = await getTranslations({ locale, namespace: "CharmFinderPage" });
  const general = await getTranslations({ locale, namespace: "General" });

  return (
    <>
      <CharmFinderView />
      <ToolSeoContent
        intro={t("seo.intro")}
        details={t.raw("seo.details")}
        faqTitle={t("seo.faqTitle")}
        faq={t.raw("seo.faq")}
        application={{
          name: t("meta.title"),
          description: t("meta.description"),
          url: `${SITE_URL}/${locale}/tools/charm-finder`,
        }}
        breadcrumb={[
          { name: general("home"), url: `${SITE_URL}/${locale}` },
          { name: general("tools"), url: `${SITE_URL}/${locale}/tools` },
          {
            name: tools("charmFinder.title"),
            url: `${SITE_URL}/${locale}/tools/charm-finder`,
          },
        ]}
        rating={{ tool: "charm-finder", summary: ratingSummary }}
        exploreToolsLabel={general("exploreAllTools")}
      />
    </>
  );
}
