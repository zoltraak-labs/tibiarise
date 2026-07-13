import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { getHomeStats } from "@/app/actions/home";
import { FeaturesSection } from "@/components/home/features-section";
import { HomeDashboard } from "@/components/home/home-dashboard";
import { HomeSearch } from "@/components/home/home-search";
import { PartnershipCard } from "@/components/partnerships/partnership-card";

export default async function Home() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "en";
  const t = await getTranslations("Homepage");
  const stats = await getHomeStats();

  return (
    <main className="w-full min-h-dvh flex flex-col">
      {/* Hero */}
      <section className="px-8 md:px-12 py-16 md:py-[72px] text-center border-b border-border/50">
        <h1 className="text-[clamp(40px,5vw,72px)] font-light tracking-[-0.035em] leading-[1.05] text-foreground mb-4">
          {t("title") || "Your Tibia Journey, Mapped."}
        </h1>
        <p className="text-[15px] text-ink leading-relaxed max-w-[440px] mx-auto mb-8">
          {t("description") ||
            "Comece agora a monitorar o progresso diário de XP do seu personagem."}
        </p>
        <div className="max-w-[480px] mx-auto">
          <HomeSearch locale={locale} />
        </div>
      </section>

      {/* Dashboard cards */}
      <HomeDashboard stats={stats} />

      <PartnershipCard placement="home-feed" className="px-8 pb-7" />

      {/* Features */}
      <FeaturesSection />
    </main>
  );
}
