import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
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
    <div className="w-full mx-auto py-12 px-4 relative">
      <div className="border border-border/50 bg-card rounded-xl overflow-hidden p-8 md:p-12">
        <div className="space-y-6">
          <div className="border-b border-border/30 pb-6 space-y-2">
            <h1 className="text-4xl md:text-5xl font-sans font-light text-foreground text-balance">
              {t("title")}
            </h1>
            <p className="text-xs text-ink font-medium">{t("updatedAt")}</p>
          </div>

          <p className="text-sm text-foreground/80 leading-relaxed font-sans">
            {t("introduction")}
          </p>

          <div className="space-y-8 pt-4">
            {sections.map((section, idx) => (
              <div key={idx} className="space-y-3">
                <h2 className="text-xl md:text-2xl font-sans font-medium text-foreground">
                  {section.title}
                </h2>
                <p className="text-sm text-foreground/75 leading-relaxed font-sans">
                  {section.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
