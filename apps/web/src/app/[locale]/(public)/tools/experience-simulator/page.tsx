import { getTranslations } from "next-intl/server";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { buildLocalizedMetadata, SITE_URL } from "@/lib/seo";
import ExperienceSimulatorView from "@/views/experience-simulator";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "ExperienceSimulatorPage.meta",
  });

  return buildLocalizedMetadata({
    locale,
    path: "/tools/experience-simulator",
    title: t("title"),
    description: t("description"),
  });
}

export default async function ExperienceSimulator({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "ExperienceSimulatorPage",
  });
  const meta = await getTranslations({
    locale,
    namespace: "ExperienceSimulatorPage.meta",
  });
  const general = await getTranslations({ locale, namespace: "General" });

  return (
    <>
      <ExperienceSimulatorView />
      <ToolSeoContent
        intro={t("seo.intro")}
        details={t.raw("seo.details")}
        faqTitle={t("seo.faqTitle")}
        faq={t.raw("seo.faq")}
        application={{
          name: meta("title"),
          description: meta("description"),
          url: `${SITE_URL}/${locale}/tools/experience-simulator`,
        }}
        breadcrumb={[
          { name: general("home"), url: `${SITE_URL}/${locale}` },
          { name: general("tools"), url: `${SITE_URL}/${locale}/tools` },
          {
            name: t("title"),
            url: `${SITE_URL}/${locale}/tools/experience-simulator`,
          },
        ]}
        exploreToolsLabel={general("exploreAllTools")}
      />
    </>
  );
}
