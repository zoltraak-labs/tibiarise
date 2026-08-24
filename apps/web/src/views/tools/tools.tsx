"use client";

import {
  ChartLineUp,
  Divide,
  MagnifyingGlass,
  SpeakerHigh,
  UsersThree,
} from "@phosphor-icons/react";
import { Card } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { PUBLIC_TOOLS, type PublicToolId } from "@/data/public-navigation";
import { Link } from "@/i18n/routing";

export default function ToolsView() {
  const t = useTranslations("ToolsPage");

  const toolIcons: Record<PublicToolId, React.ReactNode> = {
    charmFinder: <MagnifyingGlass className="h-5 w-5" />,
    lootSplit: <Divide className="h-5 w-5" />,
    compareCharacters: <UsersThree className="h-5 w-5" />,
    experienceSimulator: <ChartLineUp className="h-5 w-5" />,
    bossCompanion: <SpeakerHigh className="h-5 w-5" />,
  };

  return (
    <div className="mx-auto min-h-dvh px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12">
      <SharedBreadcrumb className="mb-3" items={[{ label: t("title") }]} />

      {/* Header */}
      <div className="pb-6 mb-6 border-b border-border">
        <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1">
          {t("title")}
        </h1>
        <p className="font-mono text-[12px] text-ink-3">{t("description")}</p>
      </div>

      {/* Tool grid — 3 columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
        {PUBLIC_TOOLS.map((tool) => (
          <Link key={tool.href} href={tool.href} className="group block">
            <Card
              radius="md"
              padding="none"
              className="cursor-pointer border border-border bg-paper-2 hover:border-border-strong transition-colors h-full flex flex-col gap-4 p-[20px]"
            >
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-full bg-sage-light border border-sage-mid flex items-center justify-center text-sage flex-shrink-0">
                  {toolIcons[tool.id]}
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <span className="rounded-full border border-sage-mid/40 bg-sage-light px-2 py-1 font-mono text-[9px] font-medium text-sage">
                    {t("freeBadge")}
                  </span>
                  {tool.isNew && (
                    <span className="rounded-full bg-ink px-2 py-1 font-mono text-[9px] font-medium tracking-[0.06em] text-paper">
                      {t("newBadge")}
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[15px] font-medium text-ink mb-[7px]">
                  {t(`tools.${tool.id}.title`)}
                </div>
                <div className="text-[13px] text-ink-2 leading-snug">
                  {t(`tools.${tool.id}.description`)}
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
