"use client";

import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { AchievementsSection } from "@/components/characters/achievements-section";
import { CharacterInformation } from "@/components/characters/character-information";
import { CharacterKpis } from "@/components/characters/character-kpis";
import { ExperienceTable } from "@/components/characters/character-table-experience";
import { ProfileHero } from "@/components/characters/profile-hero";
import { ProgressTimeline } from "@/components/characters/progress-timeline";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { Link } from "@/i18n/routing";
import type { CharacterData } from "@/models/character-data.model";
import {
  CharacterDataProvider,
  useGetCharacterData,
} from "@/queries/character-data.queries";

function CharacterPageBody() {
  const t = useTranslations();
  const { data } = useGetCharacterData();
  const isTracked = (data?.experienceTable.length ?? 0) > 0;

  return (
    <div className="pb-12">
      <ProfileHero />

      {!isTracked && (
        <div className="mx-6 mt-6 space-y-3 rounded-[24px] border border-dashed border-border-strong p-6 text-center sm:mx-8">
          <p className="font-mono text-[12px] text-ink-3">
            {t("CharacterPage.untracked.description")}
          </p>
          <Button asChild size="sm">
            <Link href="/dashboard/characters">
              {t("CharacterPage.untracked.trackButton")}
            </Link>
          </Button>
        </div>
      )}

      {isTracked && (
        <div className="mt-6 space-y-6">
          <CharacterKpis />

          <div className="px-6 sm:px-8">
            <CharacterInformation />
          </div>

          <AchievementsSection />

          <PartnershipCard
            placement="character-progress"
            className="px-6 sm:px-8"
          />

          <div className="px-6 sm:px-8">
            <ProgressTimeline />
          </div>

          <div className="px-6 sm:px-8">
            <ExperienceTable />
          </div>
        </div>
      )}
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
  const t = useTranslations("General");

  return (
    <CharacterDataProvider name={name} initialData={initialData}>
      <Suspense
        fallback={<div className="p-8 text-sm text-ink-3">{t("loading")}</div>}
      >
        <CharacterPageBody />
      </Suspense>
    </CharacterDataProvider>
  );
}
