import ToolsView from "@/views/tools/tools";
import { buildAlternates } from "@/lib/seo";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ToolsPage.meta" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: buildAlternates(locale, "/tools"),
  };
}

export default function ToolsPage() {
  return <ToolsView />;
}
