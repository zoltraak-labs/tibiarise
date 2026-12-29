"use client";

import { useState } from "react";
import {
  AccountGuide,
  type AccountGuideProps,
} from "@/components/dashboard/account-guide";
import { PreviousOwnerNotice } from "@/components/dashboard/character-actions";
import { CharacterHeader } from "@/components/dashboard/personal/character-header";
import {
  type DashboardDialog,
  DashboardDialogs,
} from "@/components/dashboard/personal/dialogs";
import {
  EmptyHero,
  EmptyNext,
  EmptyStats,
} from "@/components/dashboard/personal/empty";
import { EstimateStrip } from "@/components/dashboard/personal/estimate-strip";
import { Shortcuts } from "@/components/dashboard/personal/footer";
import {
  MonthCard,
  PlacesCard,
  SelfSection,
} from "@/components/dashboard/personal/progress";
import { RangeCard } from "@/components/dashboard/personal/range";
import { Suggestions } from "@/components/dashboard/personal/suggestions";
import type { PersonalDashboard } from "@/models/personal-dashboard.model";

export function PersonalDashboardView({
  data,
  guide,
}: {
  data: PersonalDashboard;
  guide: Omit<AccountGuideProps, "mainCharacter">;
}) {
  const [dialog, setDialog] = useState<DashboardDialog>(null);
  const openGoal = () => setDialog("goal");
  const strip = <EstimateStrip data={data} onExact={() => setDialog("xp")} />;
  const empty = data.hunts.total === 0;

  return (
    <AccountGuide {...guide} mainCharacter={data.character.name}>
      {({ reopen, banners, openVerify }) => (
        // A new character starts its own suggestion and drafts.
        <div
          key={data.character.id}
          className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-12 sm:px-8"
        >
          <CharacterHeader
            characters={data.characters}
            character={data.character}
            onAdd={openVerify}
          />
          {banners}
          {data.character.hasPreviousOwnerData && (
            <PreviousOwnerNotice characterId={data.character.id} />
          )}

          {empty ? (
            <>
              <EmptyHero characterId={data.character.id} />
              <EmptyStats data={data} />
              <RangeCard data={data} />
              <MonthCard data={data} />
              <EmptyNext onGoal={openGoal} />
            </>
          ) : (
            <>
              <Suggestions
                data={data}
                onHunt={() => setDialog("hunt")}
                onGoal={openGoal}
                strip={strip}
              />
              {data.highscore ? (
                <>
                  <RangeCard data={data} />
                  <MonthCard data={data} />
                </>
              ) : (
                <SelfSection data={data} />
              )}
              <PlacesCard data={data} />
              <Shortcuts data={data} />
            </>
          )}

          {reopen && <div className="flex justify-end">{reopen}</div>}

          <DashboardDialogs
            open={dialog}
            onClose={() => setDialog(null)}
            characterId={data.character.id}
            level={data.level}
            xpRange={
              data.outside
                ? { min: data.outside.minXp, max: data.outside.maxXp }
                : null
            }
          />
        </div>
      )}
    </AccountGuide>
  );
}
