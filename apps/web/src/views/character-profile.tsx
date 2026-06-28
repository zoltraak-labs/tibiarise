"use client";

import { CharacterInformation } from "@/components/characters/character-information";
import { Badges } from "@/components/characters/badges";
import { ProgressTimeline } from "@/components/characters/progress-timeline";
import { XpHeroStat } from "@/components/characters/xp-hero-stat";
import { ExperienceTable } from "@/components/characters/character-table-experience";
import { ProgressLog } from "@/components/progress/progress-log";
import { Search } from "@/components/search/search";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { useTranslations } from "next-intl";
import { Suspense } from "react";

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
          {/* Search strip */}
          <Search />

          {!data?.character && !isLoading ? (
            <div className="px-8 py-16 text-center text-muted-foreground text-sm">
              {t("CharacterPage.notFound")}
            </div>
          ) : (
            <>
              {data?.experienceTable && data.experienceTable.length === 0 && (
                <div className="mx-8 mb-0 bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-sm text-sm text-center">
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
                (data?.experienceTable && data.experienceTable.length > 0)) && (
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
