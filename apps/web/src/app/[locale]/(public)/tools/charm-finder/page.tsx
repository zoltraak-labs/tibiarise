import CharmFinderView from "@/views/tools/charm-finder";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { buildAlternates, SITE_URL } from "@/lib/seo";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ToolsPage" });

  return {
    title: t("charmFinder.title"),
    description: t("charmFinder.description"),
    alternates: buildAlternates(locale, "/tools/charm-finder"),
  };
}

export default async function CharmFinderPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tools = await getTranslations({ locale, namespace: "ToolsPage" });
  const t = await getTranslations({ locale, namespace: "CharmFinderPage" });
  const general = await getTranslations({ locale, namespace: "General" });

  return (
    <>
      <CharmFinderView />
      <ToolSeoContent
        intro={t("seo.intro")}
        faqTitle={t("seo.faqTitle")}
        faq={t.raw("seo.faq")}
        application={{
          name: tools("charmFinder.title"),
          description: tools("charmFinder.description"),
          url: `${SITE_URL}/${locale}/tools/charm-finder`,
        }}
        breadcrumb={[
          { name: "Home", url: `${SITE_URL}/${locale}` },
          { name: "Tools", url: `${SITE_URL}/${locale}/tools` },
          {
            name: tools("charmFinder.title"),
            url: `${SITE_URL}/${locale}/tools/charm-finder`,
          },
        ]}
        exploreToolsLabel={general("exploreAllTools")}
      />
    </>
  );
}
