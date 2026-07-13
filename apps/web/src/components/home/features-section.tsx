"use client";

import {
  ChartLine,
  Coins,
  Eye,
  Lightning,
  MagnifyingGlass,
  type Icon as PhosphorIcon,
  Scales,
  Skull,
  Timer,
  Users,
} from "@phosphor-icons/react";
import { Card } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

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
    <section className="px-8 py-[52px] border-t border-border/50">
      <h2
        className="text-[36px] font-light tracking-[-0.03em] text-center text-foreground mb-2 [&_span]:text-sage [&_span]:font-medium"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: The translated heading intentionally contains trusted emphasis markup.
        dangerouslySetInnerHTML={{ __html: t.raw("title") }}
      />
      <p className="text-center text-[14px] text-ink leading-relaxed max-w-[480px] mx-auto mb-10">
        {t("subtitle")}
      </p>

      {/* 2 large */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[14px] mb-[14px]">
        {features.slice(0, 2).map((f, i) => (
          <FeatureCard key={i} feature={f} large />
        ))}
      </div>

      {/* 3 medium */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px] mb-[14px]">
        {features.slice(2, 5).map((f, i) => (
          <FeatureCard key={i + 2} feature={f} />
        ))}
      </div>

      {/* 4 small */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-[14px]">
        {features.slice(5, 9).map((f, i) => (
          <FeatureCard key={i + 5} feature={f} />
        ))}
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

function FeatureCard({
  feature,
  large = false,
}: {
  feature: Feature;
  large?: boolean;
}) {
  return (
    <Link href={feature.href} className="group block">
      <Card
        radius="md"
        padding="md"
        className="hover:bg-paper-3 hover:border-border-strong transition-colors duration-100 cursor-pointer h-full"
      >
        <div className="w-9 h-9 rounded-[var(--radius-sm)] bg-sage-light flex items-center justify-center mb-3.5">
          <feature.icon size={16} className="text-sage" weight="duotone" />
        </div>
        <div
          className={`font-medium text-foreground mb-1.5 group-hover:text-sage transition-colors ${large ? "text-[14px]" : "text-[14px]"}`}
        >
          {feature.title}
        </div>
        <p className="text-[13px] text-ink leading-snug">
          {feature.description}
        </p>
      </Card>
    </Link>
  );
}
