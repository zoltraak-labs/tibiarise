"use client";

import { Link } from "@/i18n/routing";
import {
  ArrowRight,
  Scales,
  MagnifyingGlass,
  Timer,
  Users,
  Lightning,
  ChartLine,
  Eye,
  Coins,
  Skull,
  type Icon as PhosphorIcon,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { GlowCard } from "@/components/shared/glow-card";

export function FeaturesSection() {
  const t = useTranslations("Homepage.Features");

  const features = [
    {
      icon: Lightning,
      title: t("xpTracking.title"),
      description: t("xpTracking.description"),
      href: "/dashboard",
    },
    {
      icon: ChartLine,
      title: t("profitAnalytics.title"),
      description: t("profitAnalytics.description"),
      href: "/dashboard/profit-manager",
    },
    {
      icon: Eye,
      title: t("charmFinder.title"),
      description: t("charmFinder.description"),
      href: "/tools/charm-finder",
    },
    {
      icon: Coins,
      title: t("lootSplitter.title"),
      description: t("lootSplitter.description"),
      href: "/tools/loot-split",
    },
    {
      icon: MagnifyingGlass,
      title: t("characterSearch.title"),
      description: t("characterSearch.description"),
      href: "/",
    },
    {
      icon: Scales,
      title: t("compareCharacters.title"),
      description: t("compareCharacters.description"),
      href: "/tools/compare-characters",
    },
    {
      icon: Timer,
      title: t("experienceSimulator.title"),
      description: t("experienceSimulator.description"),
      href: "/tools/experience-simulator",
    },
    {
      icon: Users,
      title: t("partyTracker.title"),
      description: t("partyTracker.description"),
      href: "/dashboard/party",
    },
    {
      icon: Skull,
      title: t("bossCompanion.title"),
      description: t("bossCompanion.description"),
      href: "/tools/boss-companion",
    },
  ];

  return (
    <section className="w-full max-w-7xl mx-auto py-24 px-6 lg:px-0">
      <div className="flex flex-col items-center text-center mb-16 space-y-4">
        <h2
          className="text-3xl md:text-5xl font-heading font-bold text-foreground text-balance"
          dangerouslySetInnerHTML={{ __html: t.raw("title") }}
        />
        <p className="text-lg text-muted-foreground max-w-2xl">
          {t("subtitle")}
        </p>
      </div>

      <div className="space-y-6">
        {/* Row 1: two large cards side by side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {features.slice(0, 2).map((feature, idx) => (
            <FeatureCard key={idx} feature={feature} large />
          ))}
        </div>

        {/* Row 2: asymmetric — wide left card + two stacked right cards */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-5">
            <FeatureCard feature={features[2]} />
          </div>
          <div className="md:col-span-7 grid grid-cols-2 gap-6">
            <FeatureCard feature={features[3]} />
            <FeatureCard feature={features[4]} />
          </div>
        </div>

        {/* Row 3: four equal cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {features.slice(5, 9).map((feature, idx) => (
            <FeatureCard key={idx + 5} feature={feature} />
          ))}
        </div>
      </div>
    </section>
  );
}

type Feature = {
  title: string;
  description: string;
  href: string;
  icon: PhosphorIcon;
};

function FeatureCard({ feature, large = false }: { feature: Feature; large?: boolean }) {
  return (
    <Link
      href={feature.href}
      className="group flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[2rem] h-full"
    >
      <GlowCard className={`w-full h-full bg-card/30 backdrop-blur-md border border-border/60 flex flex-col items-start text-left relative cursor-pointer ${large ? "p-10" : "p-7"}`}>
        <div className={`relative z-10 rounded-xl bg-primary/10 flex items-center justify-center mb-5 ${large ? "w-16 h-16" : "w-12 h-12"}`}>
          <feature.icon className={`text-primary ${large ? "w-8 h-8" : "w-6 h-6"}`} weight="duotone" />
        </div>

        <div className="relative z-10 flex-1">
          <h3 className={`font-heading font-bold mb-2 text-foreground flex items-center gap-2 group-hover:text-primary transition-colors ${large ? "text-2xl" : "text-lg"}`}>
            {feature.title}
            <ArrowRight className="w-4 h-4 opacity-0 -translate-x-3 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 text-primary" weight="bold" />
          </h3>
          <p className={`text-muted-foreground leading-relaxed ${large ? "text-base" : "text-sm"}`}>
            {feature.description}
          </p>
        </div>
      </GlowCard>
    </Link>
  );
}
