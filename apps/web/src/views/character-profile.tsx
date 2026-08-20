"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Badges } from "@/components/characters/badges";
import { CharacterHero } from "@/components/characters/character-hero";
import { CharacterInformation } from "@/components/characters/character-information";
import { CharacterSearchForm } from "@/components/characters/character-search-form";
import { ExperienceTable } from "@/components/characters/character-table-experience";
import {
  DataFreshnessNotice,
  DataFreshnessStamp,
} from "@/components/characters/data-freshness";
import { ProgressTimeline } from "@/components/characters/progress-timeline";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { ProgressLog } from "@/components/progress/progress-log";
import { Link } from "@/i18n/routing";
import type { CharacterData } from "@/models/character-data.model";
import {
  CharacterDataProvider,
  useGetCharacterData,
} from "@/queries/character-data.queries";

function CharacterPageHeader() {
  const t = useTranslations("CharacterPage");
  const { data } = useGetCharacterData();

  return (
    <header className="px-8 pt-6 pb-6 border-b border-border">
      {/* Breadcrumb */}
      <nav
        aria-label={t("breadcrumbLabel")}
        className="font-mono text-[11px] text-muted-foreground mb-3 flex items-center gap-1.5"
      >
        <Link
          href="/"
          className="inline-flex min-h-11 items-center pr-1 text-sage transition-colors hover:underline"
        >
          {t("breadcrumbHome")}
        </Link>
        <span aria-hidden="true">›</span>
        <span>{t("breadcrumb")}</span>
      </nav>

      {/* Title row: name/vocation left, inline search right */}
      <div className="flex justify-between items-end gap-6 flex-wrap">
        <div className="min-w-0 max-w-[34rem]">
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1 text-balance break-words">
            {data?.character.name ?? t("breadcrumb")}
          </h1>
          {data?.character && (
            <div className="font-mono text-[12px] text-ink-3">
              {data.character.vocation} · {data.character.world}
            </div>
          )}
          <div className="mt-1">
            <DataFreshnessStamp />
          </div>
        </div>

        <div className="shrink-0">
          <CharacterSearchForm className="w-[280px]" />
        </div>
      </div>
    </header>
  );
}

export default function CharacterProfileView({
  name,
  initialData,
}: {
  name: string;
  initialData: CharacterData;
}) {
  const t = useTranslations();

  return (
    <CharacterDataProvider name={name} initialData={initialData}>
      <Suspense
        fallback={
          <div className="p-8 text-ink-3 text-sm">{t("General.loading")}</div>
        }
      >
        <div className="pb-12">
          {/* Header: breadcrumb + title + inline search */}
          <CharacterPageHeader />

          {initialData.experienceTable.length === 0 ? (
            <div className="mx-8 mt-[14px] bg-paper-2 border border-border text-ink-3 px-4 py-3 rounded-sm font-mono text-[12px] text-center">
              {t("CharacterPage.notTracked")}
            </div>
          ) : (
            <DataFreshnessNotice />
          )}

          {/* Level, progress to next, and vocation rank */}
          <CharacterHero />

          {/* 2-col: Character card + Progress Log */}
          <div className="grid items-start md:grid-cols-2 gap-[14px] px-8 mb-[14px]">
            <div className="order-2 md:order-1">
              <CharacterInformation />
            </div>
            {initialData.experienceTable.length > 0 && (
              <div className="order-1 md:order-2">
                <ProgressLog />
              </div>
            )}
          </div>

          {/* Achievements */}
          <div className="px-8 mb-[14px]">
            <Badges />
          </div>

          <PartnershipCard
            placement="character-progress"
            className="px-8 mb-[14px]"
          />

          {/* 30-day bar chart */}
          <div className="px-8 mb-[14px]">
            <ProgressTimeline />
          </div>

          {/* XP table */}
          {initialData.experienceTable.length > 0 && (
            <div className="px-8">
              <ExperienceTable />
            </div>
          )}
        </div>
      </Suspense>
    </CharacterDataProvider>
  );
}
