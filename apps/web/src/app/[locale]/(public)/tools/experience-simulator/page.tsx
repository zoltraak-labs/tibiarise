import { getTranslations } from "next-intl/server";
import { ExperienceTable } from "@/components/seo/experience-table";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { buildLocalizedMetadata, SITE_URL } from "@/lib/seo";
import { getRatingSummary } from "@/services/tool-rating/get-rating-summary";
import ExperienceSimulatorView from "@/views/experience-simulator";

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
  const ratingSummary = await getRatingSummary("experience-simulator");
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
      <ExperienceTable
        locale={locale}
        title={t("expTable.title")}
        intro={t("expTable.intro")}
        labels={{
          level: t("expTable.level"),
          totalExperience: t("expTable.totalExperience"),
          toNextLevel: t("expTable.toNextLevel"),
        }}
      />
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
        rating={{ tool: "experience-simulator", summary: ratingSummary }}
        exploreToolsLabel={general("exploreAllTools")}
      />
    </>
  );
}
