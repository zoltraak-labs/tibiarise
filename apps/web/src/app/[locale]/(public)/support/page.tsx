import { getTranslations } from "next-intl/server";
import { buildAlternates } from "@/lib/seo";
import SupportView from "@/views/support";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SupportPage.meta" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: buildAlternates(locale, "/support"),
  };
}

export default function Support() {
  return <SupportView />;
}
