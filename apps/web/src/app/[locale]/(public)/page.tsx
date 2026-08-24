import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { getHomeStats } from "@/app/actions/home";
import { FeaturesSection } from "@/components/home/features-section";
import { HomeDashboard } from "@/components/home/home-dashboard";
import { HomeSearch } from "@/components/home/home-search";
import { PartnershipCard } from "@/components/partnerships/partnership-card";

export const revalidate = 600;

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Homepage");
  const stats = await getHomeStats();

  return (
    <div className="flex min-h-dvh w-full flex-col">
      {/* Hero */}
      <section className="border-b border-border/50 px-4 py-14 text-center sm:px-6 md:px-12 md:py-[72px]">
        <h1 className="text-[clamp(40px,5vw,72px)] font-light tracking-[-0.035em] leading-[1.05] text-foreground mb-4">
          {t("title") || "Your Tibia Journey, Mapped."}
        </h1>
        <p className="text-[15px] text-ink leading-relaxed max-w-[440px] mx-auto mb-8">
          {t("description") ||
            "Comece agora a monitorar o progresso diário de XP do seu personagem."}
        </p>
        <div className="max-w-[480px] mx-auto">
          <Suspense fallback={<div className="h-12" aria-hidden="true" />}>
            <HomeSearch locale={locale} />
          </Suspense>
        </div>
      </section>

      {/* Dashboard cards */}
      <HomeDashboard stats={stats} />

      <PartnershipCard
        placement="home-feed"
        className="px-4 pb-8 sm:px-6 lg:px-8"
      />

      {/* Features */}
      <FeaturesSection />
    </div>
  );
}
