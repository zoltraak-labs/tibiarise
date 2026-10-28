"use client";

import { useTranslations } from "next-intl";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { Link } from "@/i18n/routing";

export default function ToolsView() {
  const t = useTranslations("ToolsPage");

  // Colours follow the canvas: one tint per tool, light/dark pair.
  const tools = [
    {
      href: "/tools/loot-split",
      isNew: false,
      span: "md:col-span-3",
      icon: "M4 7h16v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z M8 7V5a4 4 0 0 1 8 0v2 M12 11v6 M9 14h6",
      tone: "bg-[#FFEDE3] text-[#B94A14] dark:bg-[#2E1D14] dark:text-[#FFA676]",
      title: t("tools.lootSplit.title"),
      description: t("tools.lootSplit.description"),
    },
    {
      href: "/tools/charm-finder",
      isNew: true,
      span: "md:col-span-3",
      icon: "M12 3l2.5 5.5L20 10l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-1.5z",
      tone: "bg-brand-tint text-brand-text",
      badge: "bg-brand-text text-brand-tint",
      title: t("tools.charmFinder.title"),
      description: t("tools.charmFinder.description"),
    },
    {
      href: "/tools/compare-characters",
      isNew: false,
      span: "md:col-span-2",
      icon: "M7 4v16 M17 4v16 M3 8h8 M13 16h8",
      tone: "bg-[#E3F6EB] text-[#167A43] dark:bg-[#16281F] dark:text-[#6BE3A2]",
      title: t("tools.compareCharacters.title"),
      description: t("tools.compareCharacters.description"),
    },
    {
      href: "/tools/experience-simulator",
      isNew: false,
      span: "md:col-span-2",
      icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2",
      tone: "bg-gold-tint text-gold-text",
      title: t("tools.experienceSimulator.title"),
      description: t("tools.experienceSimulator.description"),
    },
    {
      href: "/tools/boss-companion",
      isNew: true,
      span: "md:col-span-2",
      icon: "M4 10v4 M8 7v10 M12 4v16 M16 7v10 M20 10v4",
      tone: "bg-[#FFE6F1] text-[#B0306E] dark:bg-[#331626] dark:text-[#FF8FC4]",
      badge:
        "bg-[#B0306E] text-[#FFE6F1] dark:bg-[#FF8FC4] dark:text-[#331626]",
      title: t("tools.bossCompanion.title"),
      description: t("tools.bossCompanion.description"),
    },
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-2 sm:px-8 lg:pb-16">
      <header className="px-1 pb-2 pt-4">
        <h1
          className="font-display text-[40px] font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-[46px]"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("heading")}
        </h1>
        <p className="mt-1 text-ink-3">{t("tagline")}</p>
      </header>

      <ul className="grid grid-cols-1 gap-4 md:grid-cols-6">
        {tools.map((tool) => (
          <li key={tool.href} className={tool.span}>
            <Link
              href={tool.href}
              className="group flex h-full min-h-[260px] flex-col gap-[18px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] lift"
            >
              <div
                className={`relative flex min-h-[120px] flex-1 items-center justify-center overflow-hidden rounded-[22px] ${tool.tone}`}
                aria-hidden="true"
              >
                <svg
                  width="64"
                  height="64"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={tool.icon} />
                </svg>
                {tool.isNew && (
                  <span
                    className={`absolute right-3.5 top-3.5 rounded-full px-2.5 py-[3px] text-[12px] font-semibold ${tool.badge}`}
                  >
                    {t("newBadge")}
                  </span>
                )}
              </div>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2
                    className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
                    style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
                  >
                    {tool.title}
                  </h2>
                  <p className="text-[14px] text-ink-3">{tool.description}</p>
                </div>
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-paper-3 text-ink"
                >
                  →
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <PartnershipCard placement="tools-directory" className="mt-6" />
    </div>
  );
}
