import { GlowCard } from "@/components/shared/glow-card";
import { getTranslations } from "next-intl/server";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | TibiaRise",
};

export default async function PrivacyPolicyPage() {
  const t = await getTranslations("PrivacyPolicy");
  const sections = t.raw("sections") as Array<{ title: string; content: string }>;

  return (
    <div className="w-full max-w-4xl mx-auto py-12 px-4 relative">
      <GlowCard className="border border-border/50 bg-card/40 backdrop-blur-md shadow-soft rounded-[2rem] overflow-hidden p-8 md:p-12">
        <div className="space-y-6">
          <div className="border-b border-border/30 pb-6 space-y-2">
            <h1 className="text-4xl md:text-5xl font-heading font-black text-foreground bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">
              {t("title")}
            </h1>
            <p className="text-xs text-muted-foreground font-medium">
              {t("updatedAt")}
            </p>
          </div>

          <p className="text-sm text-foreground/80 leading-relaxed font-sans">
            {t("introduction")}
          </p>

          <div className="space-y-8 pt-4">
            {sections.map((section, idx) => (
              <div key={idx} className="space-y-3">
                <h2 className="text-xl md:text-2xl font-heading font-bold text-foreground">
                  {section.title}
                </h2>
                <p className="text-sm text-foreground/75 leading-relaxed font-sans">
                  {section.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      </GlowCard>
    </div>
  );
}
