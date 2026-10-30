import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  COMPANION_DOWNLOAD_URL,
  companionVideo,
  getCompanionRelease,
} from "@/lib/companion-download";
import { buildLocalizedMetadata } from "@/lib/seo";
import CompanionLandingView from "@/views/companion-landing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "CompanionLanding.meta",
  });

  return buildLocalizedMetadata({
    locale,
    path: "/companion",
    title: t("title"),
    description: t("description"),
  });
}

export default async function CompanionLandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const release = await getCompanionRelease();

  return (
    <CompanionLandingView
      downloadUrl={COMPANION_DOWNLOAD_URL}
      version={release.version}
      size={release.size}
      video={companionVideo(locale)}
    />
  );
}
