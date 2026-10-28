"use client";

import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { AchievementsSection } from "@/components/characters/achievements-section";
import { CharacterInformation } from "@/components/characters/character-information";
import { CharacterKpis } from "@/components/characters/character-kpis";
import { CharacterSide } from "@/components/characters/character-side";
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

  if (!isTracked) {
    return (
      <div className="pb-12">
        <ProfileHero />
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
      </div>
    );
  }

  return (
    <div className="pb-12">
      <ProfileHero />

      <div className="mt-6 grid gap-6 px-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-6">
          <CharacterKpis />
          <CharacterInformation />
          <AchievementsSection />
          <PartnershipCard placement="character-progress" />
          <ProgressTimeline />
          <ExperienceTable />
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <CharacterSide />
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
