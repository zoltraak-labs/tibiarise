import { getTranslations, setRequestLocale } from "next-intl/server";
import { buildLocalizedMetadata } from "@/lib/seo";
import StreamersLandingView from "@/views/streamers-landing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "StreamersLanding.meta",
  });

  return buildLocalizedMetadata({
    locale,
    path: "/streamers",
    title: t("title"),
    description: t("description"),
  });
}

export default async function StreamersLandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <StreamersLandingView />;
}
