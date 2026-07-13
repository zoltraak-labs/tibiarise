import { getTranslations } from "next-intl/server";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { buildAlternates, SITE_URL } from "@/lib/seo";
import CompareCharactersView from "@/views/compare-characters";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "CompareCharactersPage.meta",
  });

  return {
    title: t("title"),
    description: t("description"),
    alternates: buildAlternates(locale, "/tools/compare-characters"),
  };
}

export default async function CompareCharacters({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "CompareCharactersPage",
  });
  const meta = await getTranslations({
    locale,
    namespace: "CompareCharactersPage.meta",
  });
  const general = await getTranslations({ locale, namespace: "General" });

  return (
    <>
      <CompareCharactersView />
      <ToolSeoContent
        intro={t("seo.intro")}
        faqTitle={t("seo.faqTitle")}
        faq={t.raw("seo.faq")}
        application={{
          name: meta("title"),
          description: meta("description"),
          url: `${SITE_URL}/${locale}/tools/compare-characters`,
        }}
        breadcrumb={[
          { name: "Home", url: `${SITE_URL}/${locale}` },
          { name: "Tools", url: `${SITE_URL}/${locale}/tools` },
          {
            name: t("title"),
            url: `${SITE_URL}/${locale}/tools/compare-characters`,
          },
        ]}
        exploreToolsLabel={general("exploreAllTools")}
      />
    </>
  );
}
