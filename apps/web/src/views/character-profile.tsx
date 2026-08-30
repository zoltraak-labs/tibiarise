"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Suspense, useState } from "react";
import { Badges } from "@/components/characters/badges";
import { CharacterInformation } from "@/components/characters/character-information";
import { ExperienceTable } from "@/components/characters/character-table-experience";
import { ProgressTimeline } from "@/components/characters/progress-timeline";
import { XpHeroStat } from "@/components/characters/xp-hero-stat";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { ProgressLog } from "@/components/progress/progress-log";
import { Link, useRouter } from "@/i18n/routing";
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
    <div className="px-8 pt-6 pb-6 border-b border-border">
      {/* Breadcrumb */}
      <div className="font-mono text-[11px] text-muted-foreground mb-3 flex items-center gap-1.5">
        <Link href="/" className="text-sage hover:underline transition-colors">
          Home
        </Link>
        <span>›</span>
        <span>{t("breadcrumb")}</span>
      </div>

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
                className="border-none bg-transparent h-9 px-3 text-[13px] text-ink placeholder:text-ink-4 outline-none w-[220px]"
              />
              <button
                type="submit"
                aria-label="Search"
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

          {initialData.experienceTable.length === 0 && (
            <div className="mx-8 mt-[14px] bg-paper-2 border border-dashed border-border-strong rounded-md p-6 text-center space-y-3">
              <p className="text-ink-3 font-mono text-[12px]">
                {t("CharacterPage.untracked.description")}
              </p>
              <Button asChild variant="accent" size="sm">
                <Link href="/dashboard/characters">
                  {t("CharacterPage.untracked.trackButton")}
                </Link>
              </Button>
            </div>
          )}

          {/* XP Hero */}
          {initialData.experienceTable.length > 0 && <XpHeroStat />}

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
