import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalDocument } from "@/components/legal/legal-document";
import { buildLocalizedMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PrivacyPolicy" });

  return buildLocalizedMetadata({
    locale,
    path: "/privacy",
    title: `${t("title")} | TibiaRise`,
    description: t("introduction"),
  });
}

export default async function PrivacyPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("PrivacyPolicy");
  const sections = t.raw("sections") as Array<{
    title: string;
    content: string;
  }>;

  return (
    <LegalDocument
      title={t("title")}
      updatedAt={t("updatedAt")}
      introduction={t("introduction")}
      sections={sections}
    />
  );
}
