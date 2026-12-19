"use client";

import { Button, vocationCssVars } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { AchievementsSection } from "@/components/characters/achievements-section";
import { CharacterKpis } from "@/components/characters/character-kpis";
import { CharacterProfitSection } from "@/components/characters/character-profit-section";
import { CharacterSide } from "@/components/characters/character-side";
import { ExperienceTable } from "@/components/characters/character-table-experience";
import { CompanionTimeline } from "@/components/characters/companion-timeline";
import { ProfileHero } from "@/components/characters/profile-hero";
import { ProgressTimeline } from "@/components/characters/progress-timeline";
import { RiseCardSection } from "@/components/characters/rise-card-section";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { FaiscaNote } from "@/components/pet/faisca-note";
import { ProfilePet } from "@/components/pet/profile-pet";
import { SocialBlock } from "@/components/social/social-block";
import type { PublicPet } from "@/domains/pet/pet-state";
import { Link } from "@/i18n/routing";
import type { CharacterData } from "@/models/character-data.model";
import {
  CharacterDataProvider,
  useGetCharacterData,
} from "@/queries/character-data.queries";

const PAGE_CLASS =
  "mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-[72px] pt-2 sm:px-8";

function CharacterPageBody({ pet }: { pet: PublicPet | null }) {
  const t = useTranslations();
  const { data } = useGetCharacterData();
  const isTracked = (data?.experienceTable.length ?? 0) > 0;
  // On this page the vocation colour replaces indigo as the accent.
  const accent = {
    "--voc": "var(--brand)",
    "--voc-text": "var(--brand-text)",
    "--voc-tint": "var(--brand-tint)",
    ...vocationCssVars(data?.character.vocation),
  } as React.CSSProperties;

  if (!isTracked) {
    return (
      <div className={PAGE_CLASS} style={accent}>
        <ProfileHero />
        <div className="space-y-3 rounded-[24px] border border-dashed border-border-strong p-6 text-center">
          <p className="text-[13px] text-ink-3">
            {t("CharacterPage.untracked.description")}
          </p>
          <FaiscaNote kind="tracking" />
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
    <div className={PAGE_CLASS} style={accent}>
      <ProfileHero />
      <SocialBlock name={data?.character.name ?? ""} />
      {pet && <ProfilePet pet={pet} />}
      <CharacterKpis />
      <AchievementsSection />
      <RiseCardSection />

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <ProgressTimeline />
          <ExperienceTable />
          <PartnershipCard placement="character-progress" />
          {/* Fetched after mount and hidden when empty: keep them last so
              they never push down content that is already on screen. */}
          <CharacterProfitSection />
          <CompanionTimeline />
        </div>
        <CharacterSide />
      </div>
    </div>
  );
}

export default function CharacterProfileView({
  name,
  initialData,
  pet = null,
}: {
  name: string;
  initialData: CharacterData;
  pet?: PublicPet | null;
}) {
  const t = useTranslations("General");

  return (
    <CharacterDataProvider name={name} initialData={initialData}>
      <Suspense
        fallback={<div className="p-8 text-sm text-ink-3">{t("loading")}</div>}
      >
        <CharacterPageBody pet={pet} />
      </Suspense>
    </CharacterDataProvider>
  );
}
