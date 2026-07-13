"use client";

import { Link } from "@/i18n/routing";
import {
  MagnifyingGlass,
  Divide,
  UsersThree,
  ChartLineUp,
  SpeakerHigh,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { Card } from "@tibiarise/ui";
import { PartnershipCard } from "@/components/partnerships/partnership-card";

export default function ToolsView() {
  const t = useTranslations("ToolsPage");

  const tools = [
    {
      href: "/tools/charm-finder",
      isNew: true,
      icon: <MagnifyingGlass className="w-5 h-5" />,
      title: t("tools.charmFinder.title"),
      description: t("tools.charmFinder.description"),
    },
    {
      href: "/tools/loot-split",
      isNew: false,
      icon: <Divide className="w-5 h-5" />,
      title: t("tools.lootSplit.title"),
      description: t("tools.lootSplit.description"),
    },
    {
      href: "/tools/compare-characters",
      isNew: false,
      icon: <UsersThree className="w-5 h-5" />,
      title: t("tools.compareCharacters.title"),
      description: t("tools.compareCharacters.description"),
    },
    {
      href: "/tools/experience-simulator",
      isNew: false,
      icon: <ChartLineUp className="w-5 h-5" />,
      title: t("tools.experienceSimulator.title"),
      description: t("tools.experienceSimulator.description"),
    },
    {
      href: "/tools/boss-companion",
      isNew: true,
      icon: <SpeakerHigh className="w-5 h-5" />,
      title: t("tools.bossCompanion.title"),
      description: t("tools.bossCompanion.description"),
    },
  ];

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh mx-auto">
      {/* Breadcrumb */}
      <div className="font-mono text-[11px] text-ink-3 flex items-center gap-1.5 mb-3">
        <Link href="/" className="text-sage hover:underline">
          Home
        </Link>
        <span>›</span>
        <span>TibiaRise Arsenal</span>
      </div>

      {/* Header */}
      <div className="pb-6 mb-6 border-b border-border">
        <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1">
          TibiaRise Arsenal
        </h1>
        <p className="font-mono text-[12px] text-ink-3">
          {t("description")}
        </p>
      </div>

      {/* Tool grid — 3 columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
        {tools.map((tool) => (
          <Link key={tool.href} href={tool.href} className="group block">
            <Card
              radius="md"
              padding="none"
              className="cursor-pointer border border-border bg-paper-2 hover:border-border-strong transition-colors h-full flex flex-col gap-4 p-[20px]"
            >
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-full bg-sage-light border border-sage-mid flex items-center justify-center text-sage flex-shrink-0">
                  {tool.icon}
                </div>
                {tool.isNew && (
                  <span className="font-mono text-[9px] font-medium tracking-[0.06em] bg-ink text-paper px-[8px] py-[3px] rounded-full">
                    {t("newBadge")}
                  </span>
                )}
              </div>
              <div>
                <div className="text-[15px] font-medium text-ink mb-[7px]">
                  {tool.title}
                </div>
                <div className="text-[13px] text-ink-2 leading-snug">
                  {tool.description}
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <PartnershipCard placement="tools-directory" className="mt-6" />
    </div>
  );
}
