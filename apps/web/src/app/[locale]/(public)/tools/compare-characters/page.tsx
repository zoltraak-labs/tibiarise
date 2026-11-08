import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { buildLocalizedMetadata, SITE_URL } from "@/lib/seo";
import { getRatingSummary } from "@/services/tool-rating/get-rating-summary";
import CompareCharactersView from "@/views/compare-characters";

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
    namespace: "CompareCharactersPage.meta",
  });

  return buildLocalizedMetadata({
    locale,
    path: "/tools/compare-characters",
    title: t("title"),
    description: t("description"),
  });
}

export default async function CompareCharacters({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ratingSummary = await getRatingSummary("compare-characters");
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
      {/* The view reads ?a=&b= from the URL, which needs a Suspense boundary. */}
      <Suspense>
        <CompareCharactersView />
      </Suspense>
      <div className="mx-auto w-full max-w-[1200px]">
        <ToolSeoContent
          intro={t("seo.intro")}
          details={t.raw("seo.details")}
          faqTitle={t("seo.faqTitle")}
          faq={t.raw("seo.faq")}
          application={{
            name: meta("title"),
            description: meta("description"),
            url: `${SITE_URL}/${locale}/tools/compare-characters`,
          }}
          breadcrumb={[
            { name: general("home"), url: `${SITE_URL}/${locale}` },
            { name: general("tools"), url: `${SITE_URL}/${locale}/tools` },
            {
              name: t("title"),
              url: `${SITE_URL}/${locale}/tools/compare-characters`,
            },
          ]}
          rating={{ tool: "compare-characters", summary: ratingSummary }}
          exploreToolsLabel={general("exploreAllTools")}
        />
      </div>
    </>
  );
}
