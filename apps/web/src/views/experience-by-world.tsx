"use client";
import { ExperienceByWorldTable } from "@/components/experience-by-world/experience-by-world-table";
import { SearchBarExperienceByWorld } from "@/components/experience-by-world/search-bar";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { Suspense } from "react";

export default function ExperienceByWorld() {
  const t = useTranslations("ExperienceByWorldPage");

  return (
    <HydrationBoundaryCustom>
      <Suspense>
        <div className="min-h-dvh px-8 py-6 pb-12">
          {/* Breadcrumb */}
          <div className="font-mono text-[11px] text-muted-foreground flex items-center gap-1.5 mb-3">
            <Link href="/" className="text-sage hover:underline">Home</Link>
            <span>›</span>
            <span>{t("title")}</span>
          </div>

          {/* Header + inline filters */}
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 mb-6 border-b border-border/50">
            <div>
              <h1 className="text-[30px] font-medium tracking-[-0.03em] text-foreground mb-1">
                {t("title")}
              </h1>
              <p className="font-mono text-[12px] text-muted-foreground">{t("subtitle")}</p>
            </div>
            <SearchBarExperienceByWorld />
          </div>

          {/* Table with server banner, podium, vocation filter */}
          <ExperienceByWorldTable />
        </div>
      </Suspense>
    </HydrationBoundaryCustom>
  );
}
