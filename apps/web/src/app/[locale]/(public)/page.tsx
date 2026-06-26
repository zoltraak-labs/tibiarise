import { getHomeStats } from "@/app/actions/home";
import { BentoGrid } from "@/components/home/bento-grid";
import { FeaturesSection } from "@/components/home/features-section";
import { HomeSearch } from "@/components/home/home-search";
import { ProfitTicker } from "@/components/home/profit-ticker";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { searchBarSchema } from "../../schemas/search-bar";

const formSchema = searchBarSchema;

export default async function Home() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "en";
  const t = await getTranslations("Homepage");
  const stats = await getHomeStats();

  return (
    <main className="w-full min-h-[80dvh] flex flex-col justify-center py-6 md:py-12 gap-12 relative">
      {/* Ambient hero glow */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/3 w-[600px] h-[400px] rounded-full bg-primary/10 blur-[120px] dark:bg-primary/8" />

      <div className="flex flex-col items-center text-center max-w-3xl mx-auto gap-8 py-8 relative z-10 w-full">
        <div className="space-y-4">
          <h1 className="text-6xl md:text-8xl font-heading font-black tracking-tight text-foreground pb-2 text-balance">
            {t("title") || "Tibia Rise"}
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground font-medium max-w-lg mx-auto leading-relaxed text-balance">
            {t("description") || "Discover a new level of immersion in Tibia."}
          </p>
        </div>

        <div className="w-full max-w-2xl">
          <HomeSearch locale={locale} />
        </div>
      </div>

      <div className="w-full relative z-10">
        <BentoGrid stats={stats} />
      </div>

      <section className="w-full relative z-10">
        <ProfitTicker
          recentHunts={stats.recentHunts}
          totalProfit={stats.totalProfit}
        />
      </section>

      <FeaturesSection />
    </main>
  );
}
