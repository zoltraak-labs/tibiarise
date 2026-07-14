import { getTranslations } from "next-intl/server";
import { buildLocalizedMetadata } from "@/lib/seo";
import SupportView from "@/views/support";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SupportPage.meta" });

  return buildLocalizedMetadata({
    locale,
    path: "/support",
    title: t("title"),
    description: t("description"),
  });
}

export default function Support() {
  return <SupportView />;
}
