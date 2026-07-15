import { getTranslations } from "next-intl/server";
import { buildLocalizedMetadata } from "@/lib/seo";
import ToolsView from "@/views/tools/tools";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ToolsPage.meta" });

  return buildLocalizedMetadata({
    locale,
    path: "/tools",
    title: t("title"),
    description: t("description"),
  });
}

export default function ToolsPage() {
  return <ToolsView />;
}
