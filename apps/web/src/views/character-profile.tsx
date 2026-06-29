"use client";

import { CharacterInformation } from "@/components/characters/character-information";
import { Badges } from "@/components/characters/badges";
import { ProgressTimeline } from "@/components/characters/progress-timeline";
import { XpHeroStat } from "@/components/characters/xp-hero-stat";
import { ExperienceTable } from "@/components/characters/character-table-experience";
import { ProgressLog } from "@/components/progress/progress-log";
import { Link, useRouter } from "@/i18n/routing";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { getCookie } from "cookies-next/client";
import { Suspense, useState } from "react";

function CharacterPageHeader() {
  const t = useTranslations("CharacterPage");
  const { data } = useGetCharacterData();
  const router = useRouter();
  const locale = (getCookie("NEXT_LOCALE") as string) || "en";
  const [searchValue, setSearchValue] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    if (trimmed.length >= 2) {
      router.push(`/${locale}/character/${trimmed}`);
    }
  };

  return (
    <div className="px-8 pt-6 pb-6 border-b border-border/50">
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
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1 truncate">
            {data?.character.name ?? t("breadcrumb")}
          </h1>
          {data?.character && (
            <div className="font-mono text-[12px] text-muted-foreground">
              {data.character.vocation} · {data.character.world}
            </div>
          )}
        </div>

        <div className="shrink-0">
          <div className="font-mono text-[9px] tracking-[0.1em] uppercase text-muted-foreground mb-1.5">
            {t("searchAnother.label")}
          </div>
          <form onSubmit={handleSearch}>
            <div className="flex bg-muted/40 border border-border/70 rounded-[var(--radius-sm)] overflow-hidden focus-within:border-sage/50 focus-within:ring-2 focus-within:ring-sage/10 transition-all">
              <input
                type="text"
                placeholder={t("searchAnother.placeholder")}
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                className="border-none bg-transparent h-9 px-3 text-[13px] text-foreground placeholder:text-muted-foreground/60 outline-none w-[220px]"
              />
              <button
                type="submit"
                aria-label="Search"
                className="px-3 bg-foreground text-background hover:bg-foreground/90 transition-colors"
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

export default function CharacterProfileView() {
  const t = useTranslations();
  const { data, isLoading } = useGetCharacterData();

  return (
    <HydrationBoundaryCustom>
      <Suspense
        fallback={
          <div className="p-8 text-muted-foreground text-sm">
            {t("General.loading")}
          </div>
        }
      >
        <div className="pb-12">
          {/* Header: breadcrumb + title + inline search */}
          <CharacterPageHeader />

          {!data?.character && !isLoading ? (
            <div className="px-8 py-16 text-center text-muted-foreground text-sm">
              {t("CharacterPage.notFound")}
            </div>
          ) : (
            <>
              {data?.experienceTable && data.experienceTable.length === 0 && (
                <div className="mx-8 mt-[14px] bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-sm text-sm text-center">
                  {t("CharacterPage.notTracked")}
                </div>
              )}

              {/* XP Hero */}
              <XpHeroStat />

              {/* 2-col: Character card + Progress Log */}
              <div className="grid md:grid-cols-2 gap-[14px] px-8 mb-[14px]">
                <CharacterInformation />
                {(isLoading ||
                  (data?.experienceTable &&
                    data.experienceTable.length > 0)) && <ProgressLog />}
              </div>

              {/* Achievements */}
              <div className="px-8 mb-[14px]">
                <Badges />
              </div>

              {/* 30-day bar chart */}
              <div className="px-8 mb-[14px]">
                <ProgressTimeline />
              </div>

              {/* XP table */}
              {(isLoading ||
                (data?.experienceTable &&
                  data.experienceTable.length > 0)) && (
                <div className="px-8">
                  <ExperienceTable />
                </div>
              )}
            </>
          )}
        </div>
      </Suspense>
    </HydrationBoundaryCustom>
  );
}
