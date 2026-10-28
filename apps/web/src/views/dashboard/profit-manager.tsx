"use client";

import {
  AchievementBadge,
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
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  DISPLAY_FONT,
  GOLD_HUNTER_GLYPH,
} from "@/components/dashboard/account-glyphs";
import { AddProfitEntry } from "@/components/profit-manager/add-profit-entry";
import { ProfitManagerCards } from "@/components/profit-manager/profit-manager-cards";
import { ProfitTable } from "@/components/profit-manager/profit-table/profit-table";
import { Link } from "@/i18n/routing";
import { useProfitHistory } from "@/queries/profit-manager.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";

const HERO_GLOW =
  "radial-gradient(70% 100% at 0% 100%, color-mix(in srgb, var(--gold-text) 16%, transparent), transparent 60%)";

export const ProfitManagerView = () => {
  const session = useSession();
  const t = useTranslations("Dashboard.ProfitManagerPage");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { data: characters, isLoading: isLoadingCharacters } =
    useGetUserCharacters(session.data?.user?.email || "");
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (characters && characters.length > 0 && !selectedCharacter) {
      setSelectedCharacter(characters[0].id);
    }
  }, [characters, selectedCharacter]);

  const { data: history, isLoading: isLoadingHistory } = useProfitHistory(
    selectedCharacter || "",
  );
  const current = characters?.find((c) => c.id === selectedCharacter);
  const noCharacters =
    !isLoadingCharacters && (!characters || characters.length === 0);
  const isPageLoading =
    session.status === "loading" ||
    isLoadingCharacters ||
    Boolean(selectedCharacter && isLoadingHistory);
  const isEmpty = !history || history.length === 0;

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
                  setIsDialogOpen={setIsDialogOpen}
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
          <Skeleton className="h-[360px] rounded-[32px]" />
        </>
      ) : (
        <>
          <ProfitManagerCards empty={isEmpty} />

          {isEmpty ? (
            <section
              data-reveal=""
              aria-labelledby="profit-empty"
              className="flex flex-wrap items-center gap-8 rounded-[36px] bg-paper-2 p-6 shadow-[var(--shadow)] sm:p-10"
              style={{ backgroundImage: HERO_GLOW }}
            >
              <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3.5">
                <AchievementBadge
                  glyph={GOLD_HUNTER_GLYPH}
                  tier="none"
                  locked
                  size={72}
                  label={t("empty.badge")}
                />
                <h2
                  id="profit-empty"
                  className="font-display text-[clamp(28px,4vw,34px)] font-semibold leading-[1.15] tracking-[-0.015em] text-ink"
                  style={DISPLAY_FONT}
                >
                  {current
                    ? t("empty.titleFor", { name: current.name })
                    : t("empty.title")}
                </h2>
                <p className="max-w-[440px] text-ink-3">
                  {t("empty.description")}
                </p>
                <ol className="mt-1 flex flex-col gap-2">
                  {(["step1", "step2", "step3"] as const).map((step, i) => (
                    <li
                      key={step}
                      className="flex items-center gap-3 text-[14px] text-ink"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex size-[26px] shrink-0 items-center justify-center rounded-full bg-paper-3 text-[12px] font-semibold"
                      >
                        {i + 1}
                      </span>
                      {t(`empty.${step}`)}
                    </li>
                  ))}
                </ol>
              </div>
              <div className="min-w-0 flex-[1_1_420px] rounded-[28px] bg-paper-2 p-5 shadow-[var(--shadow)]">
                <AddProfitEntry
                  character={selectedCharacter ?? undefined}
                  setIsDialogOpen={setIsDialogOpen}
                />
              </div>
            </section>
          ) : (
            <ProfitTable character={String(selectedCharacter)} />
          )}
        </>
      )}
    </div>
  );
};
