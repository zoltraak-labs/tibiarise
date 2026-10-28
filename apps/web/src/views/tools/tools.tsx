"use client";

import {
  ChartLineUp,
  Divide,
  MagnifyingGlass,
  SpeakerHigh,
  UsersThree,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { Link } from "@/i18n/routing";

export default function ToolsView() {
  const t = useTranslations("ToolsPage");
  const general = useTranslations("General");

  // The first two tools are the large cards; the rest sit underneath.
  const tools = [
    {
      href: "/tools/charm-finder",
      isNew: true,
      large: true,
      icon: <MagnifyingGlass size={40} weight="duotone" />,
      title: t("tools.charmFinder.title"),
      description: t("tools.charmFinder.description"),
    },
    {
      href: "/tools/loot-split",
      isNew: false,
      large: true,
      icon: <Divide size={40} weight="duotone" />,
      title: t("tools.lootSplit.title"),
      description: t("tools.lootSplit.description"),
    },
    {
      href: "/tools/compare-characters",
      isNew: false,
      large: false,
      icon: <UsersThree size={32} weight="duotone" />,
      title: t("tools.compareCharacters.title"),
      description: t("tools.compareCharacters.description"),
    },
    {
      href: "/tools/experience-simulator",
      isNew: false,
      large: false,
      icon: <ChartLineUp size={32} weight="duotone" />,
      title: t("tools.experienceSimulator.title"),
      description: t("tools.experienceSimulator.description"),
    },
    {
      href: "/tools/boss-companion",
      isNew: true,
      large: false,
      icon: <SpeakerHigh size={32} weight="duotone" />,
      title: t("tools.bossCompanion.title"),
      description: t("tools.bossCompanion.description"),
    },
  ];

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[1200px] px-6 pb-12 pt-6 sm:px-8">
      <nav
        aria-label={general("breadcrumbLabel")}
        className="mb-3 flex items-center gap-1.5 font-mono text-[11px] text-ink-3"
      >
        <Link href="/" className="hover:text-ink hover:underline">
          {general("home")}
        </Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{general("tools")}</span>
      </nav>

      <header className="mb-8 border-b border-border pb-6">
        <h1
          className="font-display text-[44px] font-medium leading-none tracking-[-0.02em] text-ink sm:text-[56px]"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          TibiaRise Arsenal
        </h1>
        <p className="mt-3 font-mono text-[12px] text-ink-3">
          {t("description")}
        </p>
      </header>

      <ul className="grid grid-cols-1 gap-4 md:grid-cols-6">
        {tools.map((tool) => (
          <li
            key={tool.href}
            className={tool.large ? "md:col-span-3" : "md:col-span-2"}
          >
            <Link
              href={tool.href}
              className="group flex h-full flex-col gap-5 rounded-[28px] bg-paper-2 p-5 transition-transform hover:-translate-y-0.5 motion-reduce:transform-none"
            >
              <div
                className={`relative flex items-center justify-center rounded-[20px] bg-brand-tint text-brand-text ${tool.large ? "h-44" : "h-32"}`}
                aria-hidden="true"
              >
                {tool.icon}
                {tool.isNew && (
                  <span className="absolute right-3 top-3 rounded-full bg-brand px-2.5 py-1 font-mono text-[10px] font-medium text-[#0d0e10]">
                    {t("newBadge")}
                  </span>
                )}
              </div>
              <div className="px-1 pb-1">
                <h2 className="mb-1.5 text-[17px] font-medium text-ink">
                  {tool.title}
                </h2>
                <p className="text-[13px] leading-snug text-ink-2">
                  {tool.description}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <PartnershipCard placement="tools-directory" className="mt-6" />
    </div>
  );
}
