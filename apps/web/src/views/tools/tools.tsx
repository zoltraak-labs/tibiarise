"use client";

import { GlowCard } from "@/components/shared/glow-card";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/routing";
import { getCookie } from "cookies-next/client";
import { Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

export default function ToolsView() {
  const locale = getCookie("NEXT_LOCALE");
  const t = useTranslations("ToolsPage");

  const tools = [
    {
      href: "/tools/charm-finder",
      glowColor: "rgba(129, 140, 248, 0.15)",
      badge: "New",
      imageSrc: "/assets/charms/Carnage_Icon.gif",
      title: t("tools.charmFinder.title"),
      description: t("tools.charmFinder.description"),
      alt: "Charm Finder Icon",
    },
    {
      href: "/tools/loot-split",
      glowColor: "rgba(129, 140, 248, 0.15)",
      imageSrc: "/assets/Bar_of_Gold.gif",
      title: t("tools.lootSplit.title"),
      description: t("tools.lootSplit.description"),
      alt: "Bar of Gold Icon",
    },
    {
      href: "/tools/compare-characters",
      glowColor: "rgba(129, 140, 248, 0.15)",
      imageSrc: "/assets/Spying_Eye.webp",
      title: t("tools.compareCharacters.title"),
      description: t("tools.compareCharacters.description"),
      alt: "Spying Eye Icon",
    },
    {
      href: "/tools/experience-simulator",
      glowColor: "rgba(129, 140, 248, 0.15)",
      imageSrc: "/assets/XP_Boost.webp",
      title: t("tools.experienceSimulator.title"),
      description: t("tools.experienceSimulator.description"),
      alt: "XP Boost Icon",
    },
    {
      href: "/tools/boss-companion",
      glowColor: "rgba(129, 140, 248, 0.15)",
      badge: "New",
      icon: <Volume2 className="w-12 h-12 text-primary" />,
      title: "Boss Companion",
      description:
        locale === "pt"
          ? "Salas sincronizadas em tempo real com alertas por voz para coordenar mecânicas de bosses com seu time."
          : locale === "es"
            ? "Salas sincronizadas en tempo real con alertas de voz para coordinar mecánicas de bosses con tu equipo."
            : "Real-time synchronized rooms with voice alerts to coordinate boss mechanics with your team.",
      alt: "Boss Companion Icon",
    },
  ];

  return (
    <div className="container mx-auto py-6">
      {/* Breadcrumb */}
      <SharedBreadcrumb items={[{ label: t("title") }]} className="mb-8" />

      <div className="text-center mb-8 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <h1 className="text-4xl md:text-5xl font-heading font-bold text-transparent bg-clip-text bg-gradient-to-r from-foreground to-foreground/70">
          {t("title")}
        </h1>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          {t("description")}
        </p>
      </div>

      <div className="flex flex-wrap gap-6 md:gap-18">
        {tools.map((tool) => (
          <Link
            key={tool.href}
            href={tool.href}
            className="focus-visible:outline-none w-full sm:w-[280px] md:w-[320px] flex flex-col"
          >
            <GlowCard
              glowColor={tool.glowColor}
              className="group relative h-full p-8 flex flex-col items-center text-center gap-6 overflow-hidden rounded-[2rem] border border-border/50 bg-card/40 backdrop-blur-md shadow-soft hover:shadow-lg transition-all duration-300 focus-visible:ring-2 focus-visible:ring-primary"
            >
              {tool.badge && (
                <Badge className="absolute top-4 right-4 bg-primary text-primary-foreground shadow-sm animate-pulse">
                  {tool.badge}
                </Badge>
              )}

              <div className="relative z-10 w-full h-20 rounded-2xl shadow-inner flex items-center justify-center group-hover:border-primary/30 transition-colors duration-300">
                {tool.imageSrc ? (
                  <Image
                    src={tool.imageSrc}
                    width={48}
                    height={48}
                    alt={tool.alt}
                    className="drop-shadow-md"
                    unoptimized
                  />
                ) : (
                  tool.icon
                )}
              </div>

              <div className="relative z-10 space-y-2">
                <h2 className="text-2xl font-bold group-hover:text-primary transition-colors duration-300">
                  {tool.title}
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed line-clamp-2">
                  {tool.description}
                </p>
              </div>

              <div className="mt-auto pt-4 relative z-10 opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300">
                <span className="text-primary font-medium text-sm flex items-center gap-1">
                  Open Tool <span className="text-lg">→</span>
                </span>
              </div>
            </GlowCard>
          </Link>
        ))}
      </div>
    </div>
  );
}
