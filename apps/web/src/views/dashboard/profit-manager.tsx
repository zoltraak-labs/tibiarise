"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Skeleton,
  VocationAvatar,
} from "@tibiarise/ui";
import { useSetAtom } from "jotai";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { AddProfitEntry } from "@/components/profit-manager/add-profit-entry";
import { ProfitManagerCards } from "@/components/profit-manager/profit-manager-cards";
import { SoloHuntDetailDialog } from "@/components/profit-timeline/solo-hunt-detail-dialog";
import { UnifiedProfitTimeline } from "@/components/profit-timeline/unified-profit-timeline";
import type { UnifiedProfitEntry } from "@/domains/profit/unified-profit";
import { Link } from "@/i18n/routing";
import { useUnifiedProfit } from "@/queries/profit-manager.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";
import { profitHistoryStore } from "@/stores/profit-history.store";

export const ProfitManagerView = () => {
  const session = useSession();
  const t = useTranslations("Dashboard.ProfitManagerPage");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedSoloEntry, setSelectedSoloEntry] =
    useState<UnifiedProfitEntry | null>(null);

  const { data: characters, isLoading: isLoadingCharacters } =
    useGetUserCharacters(session.data?.user?.email || "");
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(
    null,
  );

  const setProfitHistory = useSetAtom(profitHistoryStore);

  useEffect(() => {
    if (characters && characters.length > 0 && !selectedCharacter) {
      setSelectedCharacter(characters[0].id);
    }
  }, [characters, selectedCharacter]);

  const {
    data: unifiedData,
    isLoading: isLoadingUnified,
    refetch: refetchUnified,
  } = useUnifiedProfit(selectedCharacter || "");

  // Keep top 4 KPI cards synchronized with the unified entries
  useEffect(() => {
    if (unifiedData?.entries) {
      setProfitHistory({ history: unifiedData.entries });
    } else {
      setProfitHistory({ history: [] });
    }
  }, [unifiedData, setProfitHistory]);

  const current = characters?.find((c) => c.id === selectedCharacter);
  const noCharacters =
    !isLoadingCharacters && (!characters || characters.length === 0);
  const isPageLoading =
    session.status === "loading" ||
    isLoadingCharacters ||
    Boolean(selectedCharacter && isLoadingUnified);
  const isEmpty = !unifiedData?.entries || unifiedData.entries.length === 0;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 px-1 pt-2">
        <div className="min-w-0">
          <h1
            className="font-display text-[clamp(34px,6vw,46px)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink"
            style={DISPLAY_FONT}
          >
            {t("title")}
          </h1>
          <p className="mt-1 text-ink-3">{t("subtitle")}</p>
        </div>

        {!noCharacters && (
          <div className="flex flex-wrap items-center gap-2">
            {characters && characters.length > 0 && (
              <Select
                onValueChange={setSelectedCharacter}
                value={selectedCharacter || ""}
              >
                <SelectTrigger
                  aria-label={t("form.characterSelect.label")}
                  className="h-11 w-auto gap-2.5 rounded-full border-0 bg-paper-2 py-0 pr-3.5 pl-1.5 text-[14px] text-ink shadow-[var(--shadow)]"
                >
                  {current ? (
                    <span className="flex items-center gap-2.5">
                      <VocationAvatar
                        vocation={current.vocation}
                        name={current.name}
                        photoUrl={current.photoUrl}
                        size={32}
                      />
                      {current.name}
                    </span>
                  ) : (
                    <span>{t("form.characterSelect.placeholder")}</span>
                  )}
                </SelectTrigger>
                <SelectContent>
                  {characters.map((char) => (
                    <SelectItem key={char.id} value={char.id}>
                      {char.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-11 cursor-pointer items-center rounded-full bg-brand px-[18px] text-[14px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  + {t("buttons.newProfit")}
                </button>
              </DialogTrigger>
              <DialogContent className="rounded-[28px] sm:max-w-[460px]">
                <DialogHeader>
                  <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
                    {t("form.add.title")}
                  </DialogTitle>
                  <DialogDescription className="text-[13px] text-ink-3">
                    {t("form.add.description")}
                  </DialogDescription>
                </DialogHeader>
                <AddProfitEntry
                  character={selectedCharacter ?? undefined}
                  setIsDialogOpen={(open) => {
                    setIsDialogOpen(open);
                    if (!open) refetchUnified();
                  }}
                />
              </DialogContent>
            </Dialog>
          </div>
        )}
      </header>

      {noCharacters ? (
        <section
          aria-labelledby="profit-no-characters"
          className="flex flex-col items-center gap-4 rounded-[32px] bg-paper-2 px-6 py-14 text-center shadow-[var(--shadow)]"
        >
          <h2
            id="profit-no-characters"
            className="font-display text-[26px] font-semibold text-ink"
            style={DISPLAY_FONT}
          >
            {t("noCharacters.title")}
          </h2>
          <p className="max-w-[420px] text-[14px] text-ink-3">
            {t("noCharacters.description")}
          </p>
          <Link
            href="/dashboard/characters"
            className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-[14px] font-semibold text-[#0d0e10] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            + {t("noCharacters.cta")}
          </Link>
        </section>
      ) : isPageLoading ? (
        <>
          <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[118px] rounded-[24px]" />
            ))}
          </div>
          <Skeleton className="h-[520px] rounded-[32px]" />
        </>
      ) : (
        <>
          {/* Top 4 KPIs */}
          <ProfitManagerCards empty={isEmpty} />

          {/* Unified Financial Module Card */}
          <UnifiedProfitTimeline
            data={unifiedData}
            isLoading={isLoadingUnified}
            onOpenAddSolo={() => setIsDialogOpen(true)}
            heroCharacter={
              current ? { id: current.id, name: current.name } : undefined
            }
            onHuntSaved={() => refetchUnified()}
            onEditSoloEntry={(entry) => setSelectedSoloEntry(entry)}
          />

          {/* Modal for viewing details / deleting solo hunt */}
          <SoloHuntDetailDialog
            entry={selectedSoloEntry}
            open={Boolean(selectedSoloEntry)}
            onOpenChange={(open) => !open && setSelectedSoloEntry(null)}
            onDeleted={() => refetchUnified()}
          />
        </>
      )}
    </div>
  );
};
