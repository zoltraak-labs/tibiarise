import { getTranslations } from "next-intl/server";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { buildAlternates, SITE_URL } from "@/lib/seo";
import LootSplitView from "@/views/tools/loot-split";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "LootSplitPage.meta" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: buildAlternates(locale, "/tools/loot-split"),
  };
}

export default async function LootSplitPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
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
        faqTitle={t("seo.faqTitle")}
        faq={t.raw("seo.faq")}
        application={{
          name: meta("title"),
          description: meta("description"),
          url: `${SITE_URL}/${locale}/tools/loot-split`,
        }}
        breadcrumb={[
          { name: "Home", url: `${SITE_URL}/${locale}` },
          { name: "Tools", url: `${SITE_URL}/${locale}/tools` },
          { name: t("title"), url: `${SITE_URL}/${locale}/tools/loot-split` },
        ]}
        exploreToolsLabel={general("exploreAllTools")}
      />
    </>
  );
}
