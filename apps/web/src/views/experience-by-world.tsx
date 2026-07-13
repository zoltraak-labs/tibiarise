"use client";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { ExperienceByWorldTable } from "@/components/experience-by-world/experience-by-world-table";
import { SearchBarExperienceByWorld } from "@/components/experience-by-world/search-bar";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { Link } from "@/i18n/routing";

export default function ExperienceByWorld() {
  const t = useTranslations("ExperienceByWorldPage");

  return (
    <HydrationBoundaryCustom>
      <Suspense>
        <div className="min-h-dvh px-4 sm:px-8 py-6 pb-12">
          {/* Breadcrumb */}
          <div className="font-mono text-[11px] text-ink-3 flex items-center gap-1.5 mb-3">
            <Link href="/" className="text-sage hover:underline">
              Home
            </Link>
            <span>›</span>
            <span>{t("title")}</span>
          </div>

          {/* Header + inline filters */}
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 mb-6 border-b border-border">
            <div>
              <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink mb-1">
                {t("title")}
              </h1>
              <p className="font-mono text-[12px] text-ink-3">
                {t("subtitle")}
              </p>
            </div>
            <SearchBarExperienceByWorld />
          </div>

          {/* Table with server banner, podium, vocation filter */}
          <ExperienceByWorldTable />

          <PartnershipCard placement="world-ranking" className="mt-6" />
        </div>
      </Suspense>
    </HydrationBoundaryCustom>
  );
}
