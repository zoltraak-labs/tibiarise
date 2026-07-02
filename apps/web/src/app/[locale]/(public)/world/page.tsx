import ExperienceByWorld from "@/views/experience-by-world";
import { buildAlternates } from "@/lib/seo";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "ExperienceByWorldPage.meta",
  });

  return {
    title: t("title"),
    description: t("description"),
    alternates: buildAlternates(locale, "/world"),
  };
}

export default function World() {
  return <ExperienceByWorld />;
}
