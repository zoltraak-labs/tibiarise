"use client";

import { Link } from "@/i18n/routing";
import { ArrowRight, Calculator, Crown, Users } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { GlowCard } from "@/components/shared/glow-card";

interface BentoGridProps {
  stats: {
    topGainers: {
      id: string;
      characterName: string;
      value: number;
      level: number;
    }[];
    topLevel: {
      characterName: string;
      level: number;
      vocation: string;
    } | null;
    totalCharacters: number;
  };
}

export function BentoGrid({ stats }: BentoGridProps) {
  const t = useTranslations("Homepage.Bento");

  return (
    <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 md:gap-6 h-full min-h-[500px]">
      {/* Main Large Card - Rising Stars */}
      <GlowCard 
        className="col-span-1 sm:col-span-2 md:col-span-4 md:row-span-2 relative overflow-hidden rounded-[2.5rem] border border-white/5 glass-premium min-h-[320px] md:min-h-0 md:aspect-auto"
      >
        <div className="absolute inset-0 bg-[url(/four-voc.webp)] bg-cover bg-center opacity-20 transition-transform duration-1000 ease-out" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent opacity-95" />

        <div className="relative z-20 p-8 h-full flex flex-col justify-between">
          <div>
            <h3 className="text-3xl md:text-4xl font-heading font-bold mb-2 text-foreground">
              {t("risingStars.title")}
            </h3>
            <p className="text-base text-muted-foreground font-medium max-w-sm">
              {t("risingStars.subtitle")}
            </p>
          </div>

          <div className="space-y-4 mt-6">
            {stats.topGainers.length > 0 ? (
              stats.topGainers.map((char, i) => (
                <div
                  key={char.id}
                  className="flex items-center justify-between bg-white/5 dark:bg-black/30 backdrop-blur-md p-3 md:p-4 rounded-2xl border border-white/5 shadow-soft hover:bg-white/10 dark:hover:bg-black/50 transition-all duration-300 hover:scale-[1.01]"
                >
                  <div className="flex items-center gap-4">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shadow-sm ${
                        i === 0
                          ? "bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-primary/20"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div>
                      <span className="block text-base font-bold text-foreground">
                        {char.characterName}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Level {char.level}
                      </span>
                    </div>
                  </div>
                  <div className="text-sm font-mono text-success font-bold whitespace-nowrap bg-success/10 px-3 py-1 rounded-full tabular-nums">
                    +{char.value.toLocaleString()} XP
                  </div>
                </div>
              ))
            ) : (
              <div className="p-4 text-sm text-muted-foreground bg-background/40 rounded-xl border border-dashed border-border">
                No data available yet. Be the first!
              </div>
            )}

            <Link
              href="/world"
              className="inline-flex items-center text-sm font-bold text-primary hover:text-primary/80 mt-2 group/link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-md"
            >
              {t("risingStars.cta")}{" "}
              <ArrowRight className="w-4 h-4 ml-1 group-hover/link:translate-x-2 transition-transform duration-300" />
            </Link>
          </div>
        </div>
      </GlowCard>

      {/* Secondary Vertical Card - Top Level */}
      <GlowCard 
        glowColor="rgba(167, 139, 250, 0.15)"
        className="col-span-1 sm:col-span-1 md:col-span-2 md:row-span-2 relative overflow-hidden rounded-[2.5rem] border border-white/5 glass-premium flex flex-col justify-between p-6 md:p-8 min-h-[240px]"
      >
        <div className="absolute -right-20 -top-20 w-64 h-64 bg-secondary/10 rounded-full blur-[100px] transition-all duration-700" />

        <div className="relative z-10 h-full flex flex-col justify-between">
          <div>
            <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center text-secondary-foreground mb-6 shadow-lg shadow-secondary/20 transition-all duration-300">
              <Crown className="w-7 h-7 text-primary-foreground" />
            </div>

            <h4 className="text-2xl font-heading font-bold text-foreground mb-2">
              {t("topLevel.title")}
            </h4>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t("topLevel.subtitle")}
            </p>
          </div>

          <div className="mt-8 pt-8 border-t border-secondary/15">
            {stats.topLevel ? (
              <div className="transform transition-all duration-500">
                <div className="text-5xl font-black text-secondary tracking-tight font-heading">
                  {stats.topLevel.level}
                </div>
                <div className="mt-3">
                  <p className="font-bold text-lg text-foreground">
                    {stats.topLevel.characterName}
                  </p>
                  <p className="text-xs font-semibold text-secondary uppercase tracking-wider">
                    {stats.topLevel.vocation}
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-lg font-medium text-muted-foreground">
                --
              </div>
            )}
          </div>
        </div>
      </GlowCard>

      {/* Small Feature Card 1 - Community */}
      <GlowCard 
        className="col-span-1 sm:col-span-1 md:col-span-3 min-h-[9rem] md:min-h-[11rem] h-auto relative overflow-hidden rounded-[2rem] border border-white/5 glass-premium p-6 md:p-8 flex flex-col justify-between"
      >
        <div className="relative z-10 pr-14 md:pr-24">
          <h4 className="text-lg md:text-xl font-heading font-bold text-foreground">
            {t("community.title")}
          </h4>
          <p className="text-3xl md:text-4xl font-black text-primary mt-1 md:mt-2">
            {stats.totalCharacters.toLocaleString()}
          </p>
          <p className="text-xs md:text-sm text-muted-foreground mt-1 md:mt-1.5 font-medium leading-relaxed">
            {t("community.subtitle")}
          </p>
        </div>
        <div className="absolute right-6 top-6 md:right-8 md:top-1/2 md:-translate-y-1/2 w-12 h-12 md:w-16 md:h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary transition-all duration-500">
          <Users className="w-5 h-5 md:w-7 md:h-7" />
        </div>
      </GlowCard>

      {/* Small Feature Card 2 - Loot Splitter */}
      <div className="col-span-1 sm:col-span-1 md:col-span-3 min-h-[9rem] md:min-h-[11rem] h-auto">
        <Link href="/tools/loot-split" className="group block h-full w-full outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[2rem]">
          <GlowCard 
            className="h-full relative overflow-hidden rounded-[2rem] border border-white/5 glass-premium p-6 md:p-8 flex flex-col justify-between cursor-pointer"
          >
            <div className="relative z-10 pr-14 md:pr-24">
              <h4 className="text-lg md:text-xl font-heading font-bold text-foreground group-hover:text-primary transition-colors">
                {t("lootSplitter.title")}
              </h4>
              <p className="text-xs md:text-sm text-muted-foreground mt-2 md:mt-3 font-medium leading-relaxed">
                {t("lootSplitter.subtitle")}
              </p>
            </div>
            <div className="absolute right-6 top-6 md:right-8 md:top-1/2 md:-translate-y-1/2 w-12 h-12 md:w-16 md:h-16 rounded-full bg-primary/10 dark:bg-primary/20 flex items-center justify-center text-primary transition-all duration-500">
              <Calculator className="w-5 h-5 md:w-7 md:h-7" />
            </div>
          </GlowCard>
        </Link>
      </div>
    </div>
  );
}
