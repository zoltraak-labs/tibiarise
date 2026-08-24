"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { Suspense, useState } from "react";
import { Badges } from "@/components/characters/badges";
import { CharacterInformation } from "@/components/characters/character-information";
import { ExperienceTable } from "@/components/characters/character-table-experience";
import { ProgressTimeline } from "@/components/characters/progress-timeline";
import { XpHeroStat } from "@/components/characters/xp-hero-stat";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { ProgressLog } from "@/components/progress/progress-log";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { useRouter } from "@/i18n/routing";
import type { CharacterData } from "@/models/character-data.model";
import {
  CharacterDataProvider,
  useGetCharacterData,
} from "@/queries/character-data.queries";

function CharacterPageHeader() {
  const t = useTranslations("CharacterPage");
  const { data } = useGetCharacterData();
  const router = useRouter();
  const [searchValue, setSearchValue] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    if (trimmed.length >= 2) {
      router.push(`/character/${trimmed}`);
    }
  };

  return (
    <div className="border-b border-border px-4 pb-6 pt-6 sm:px-6 lg:px-8">
      <SharedBreadcrumb className="mb-3" items={[{ label: t("breadcrumb") }]} />

      {/* Title row: name/vocation left, inline search right */}
      <div className="flex justify-between items-end gap-6 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1 truncate">
            {data?.character.name ?? t("breadcrumb")}
          </h1>
          {data?.character && (
            <div className="font-mono text-[12px] text-ink-3">
              {data.character.vocation} · {data.character.world}
            </div>
          )}
        </div>

        <div className="shrink-0">
          <div className="font-mono text-[9px] tracking-[0.1em] uppercase text-ink-3 mb-1.5">
            {t("searchAnother.label")}
          </div>
          <form onSubmit={handleSearch}>
            <div className="flex bg-paper-2 border border-border-strong rounded-sm overflow-hidden focus-within:border-sage transition-colors">
              <input
                type="text"
                placeholder={t("searchAnother.placeholder")}
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                className="h-11 w-[min(220px,60vw)] border-none bg-transparent px-3 text-base text-ink outline-none placeholder:text-ink-4 sm:text-sm"
              />
              <button
                type="submit"
                aria-label={t("searchAnother.label")}
                className="px-3 bg-ink text-paper hover:opacity-90 transition-opacity"
              >
                <MagnifyingGlassIcon size={14} weight="bold" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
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

          {initialData.experienceTable.length === 0 && (
            <div className="mx-8 mt-[14px] bg-paper-2 border border-border text-ink-3 px-4 py-3 rounded-sm font-mono text-[12px] text-center">
              {t("CharacterPage.notTracked")}
            </div>
          )}

          {/* XP Hero */}
          <XpHeroStat />

          {/* 2-col: Character card + Progress Log */}
          <div className="grid md:grid-cols-2 gap-[14px] px-8 mb-[14px]">
            <CharacterInformation />
            {initialData.experienceTable.length > 0 && <ProgressLog />}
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
