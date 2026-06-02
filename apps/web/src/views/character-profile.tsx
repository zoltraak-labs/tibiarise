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
      <Suspense fallback={<div>{t("General.loading")}</div>}>
        <div className="px-4 md:px-0 container mx-auto">
          <Search />
          {!data?.character && !isLoading ? (
            <div className="text-center">{t("CharacterPage.notFound")}</div>
          ) : (
            <>
              {data?.experienceTable && data.experienceTable.length === 0 && (
                <div className="bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 p-4 mb-4 rounded-xl flex items-center justify-center font-medium text-sm text-center">
                  {t("CharacterPage.notTracked")}
                </div>
              )}
              <XpHeroStat />
              <div className="grid md:grid-cols-2 gap-4 mt-8">
                <CardBorderOrnate>
                  <CharacterInformation />
                </CardBorderOrnate>
                {(isLoading || (data?.experienceTable && data.experienceTable.length > 0)) && (
                  <ProgressLog />
                )}
              </div>
              <Badges />
              <ProgressTimeline />
              {(isLoading || (data?.experienceTable && data.experienceTable.length > 0)) && (
                <ExperienceTable />
              )}
            </>
          )}
        </div>
      </Suspense>
    </HydrationBoundaryCustom>
  );
}

// Simple layout visual wrapper helper for clean card structure if needed
function CardBorderOrnate({ children }: { children: React.ReactNode }) {
  return <div className="h-full">{children}</div>;
}
