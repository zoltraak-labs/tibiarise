"use client";

import { Link } from "@/i18n/routing";
import Image from "next/image";
import {
  ArrowRight,
  Scale,
  Search,
  Timer,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { GlowCard } from "@/components/shared/glow-card";

export function FeaturesSection() {
  const t = useTranslations("Homepage.Features");

  const features = [
    {
      image: "/assets/XP_Boost.webp",
      title: t("xpTracking.title"),
      description: t("xpTracking.description"),
      href: "/dashboard",
    },
    {
      image: "/assets/Bar_of_Gold.gif",
      title: t("profitAnalytics.title"),
      description: t("profitAnalytics.description"),
      href: "/dashboard/profit-manager",
    },
    {
      image: "/assets/Spying_Eye.webp",
      title: t("charmFinder.title"),
      description: t("charmFinder.description"),
      href: "/tools/charm-finder",
    },
    {
      image: "/assets/Gold_Coin.gif",
      title: t("lootSplitter.title"),
      description: t("lootSplitter.description"),
      href: "/tools/loot-split",
    },
    {
      icon: Search,
      title: t("characterSearch.title"),
      description: t("characterSearch.description"),
      href: "/", // Focus on search by default
    },
    {
      icon: Scale,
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
      image: "/assets/Dragon_Lord.gif",
      title: t("bossCompanion.title"),
      description: t("bossCompanion.description"),
      href: "/tools/boss-companion",
    },
  ];

  return (
    <section className="w-full max-w-7xl mx-auto py-24 px-6 lg:px-0">
      <div className="flex flex-col items-center text-center mb-16 space-y-4">
        <h2
          className="text-3xl md:text-5xl font-heading font-bold text-foreground"
          dangerouslySetInnerHTML={{ __html: t.raw("title") }}
        />
        <p className="text-lg text-muted-foreground max-w-2xl">
          {t("subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {features.map((feature, idx) => (
          <Link
            href={feature.href}
            key={idx}
            className="group flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[2rem] h-full"
          >
            <GlowCard 
              className="p-8 bg-card/30 backdrop-blur-md border border-border/60 flex flex-col items-start text-left w-full h-full relative cursor-pointer"
            >
              <div className="relative z-10 w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 shadow-sm overflow-hidden p-2">
                {"image" in feature ? (
                  <Image
                    src={feature.image!}
                    alt={feature.title}
                    width={36}
                    height={36}
                    className="object-contain w-9 h-9"
                  />
                ) : (
                  <feature.icon className="w-8 h-8 text-primary" />
                )}
              </div>

              <div className="relative z-10 flex-1">
                <h3 className="text-xl font-heading font-bold mb-3 text-foreground flex items-center gap-2 group-hover:text-primary transition-colors">
                  {feature.title}
                  <ArrowRight className="w-5 h-5 opacity-0 -translate-x-4 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 text-primary" />
                </h3>
                <p className="text-muted-foreground leading-relaxed font-medium">
                  {feature.description}
                </p>
              </div>
            </GlowCard>
          </Link>
        ))}
      </div>
    </section>
  );
}
