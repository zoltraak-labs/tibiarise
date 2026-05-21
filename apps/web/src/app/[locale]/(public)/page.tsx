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

  // Client-side form logic is extracted to a separate component or kept if we make this a client  component?
  // Since 'page.tsx' must be server for getHomeStats, we need to extract the interactive form part or pass it.

  // Wait, the current page uses useForm and router... it is 'use client'.
  // We cannot make 'use client' page async.
  // We need to keep 'page.tsx' as server component and move the client logic (form) to a component.
  // Actually, the previous implementation was 'use client'.

  // REFACTOR STRATEGY:
  // 1. Keep 'page.tsx' as SERVER component to fetch data.
  // 2. Extract the search form to 'HomeSearch.tsx' (client).
  // 3. Pass stats to BentoGrid (client).

  return (
    <main className="w-full min-h-[80vh] flex flex-col justify-center py-6 md:py-12 gap-12 relative">
      {/* 🚀 Center Hero Search Arena */}
      <div className="flex flex-col items-center text-center max-w-3xl mx-auto gap-8 py-8 relative z-10 w-full">
        <div className="space-y-4">
          <h1 className="text-6xl md:text-8xl font-heading font-black tracking-tight text-foreground bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary pb-2">
            {t("title") || "Tibia Rise"}
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground font-medium max-w-lg mx-auto leading-relaxed">
            {t("description") || "Discover a new level of immersion in Tibia."}
          </p>
        </div>

        <div className="w-full max-w-2xl">
          <HomeSearch locale={locale} />
        </div>
      </div>

      {/* 📊 Full-Width Bento Grid Section */}
      <div className="w-full relative z-10">
        <BentoGrid stats={stats} />
      </div>

      {/* New Profit Ticker Section - Full Width */}
      <section className="w-full relative z-10">
        <ProfitTicker
          recentHunts={stats.recentHunts}
          totalProfit={stats.totalProfit}
        />
      </section>

      {/* Features Section */}
      <FeaturesSection />
    </main>
  );
}
