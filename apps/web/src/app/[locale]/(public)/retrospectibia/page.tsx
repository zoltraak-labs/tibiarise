import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { RetrospectibiaSkeleton } from "@/components/retrospectibia/skeleton";
import { buildLocalizedMetadata } from "@/lib/seo";
import RetrospectibiaView from "@/views/retrospectibia";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "Retrospectibia.meta",
  });

  return buildLocalizedMetadata({
    locale,
    path: "/retrospectibia",
    title: t("title"),
    description: t("description"),
  });
}

export default async function RetrospectibiaPage() {
  const t = await getTranslations("Retrospectibia");
  return (
    <Suspense fallback={<RetrospectibiaSkeleton label={t("loading")} />}>
      <RetrospectibiaView />
    </Suspense>
  );
}
