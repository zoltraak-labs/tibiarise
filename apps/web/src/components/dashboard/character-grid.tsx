"use client";

import { PlusIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ProfileFrame,
  Skeleton,
  VocationAvatar,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  clearPreviousOwnerDataAction,
  removeCharacterAction,
} from "@/app/actions/character-ownership";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface Character {
  id: string;
  name: string;
  world: string;
  vocation?: string | null;
  /** Owner-uploaded profile photo, when visible. */
  photoUrl?: string | null;
  level: number;
  experience?: string;
  streak?: number;
  createdAt?: string;
  updatedAt?: string;
  userId?: string | null;
  verified?: boolean | null;
  verifiedAt?: string | null;
  /** An earlier owner's photos, parties or profit are still on it. */
  hasPreviousOwnerData?: boolean;
}

interface CharacterGridProps {
  characters: Character[];
  loading?: boolean;
  onAdd?: () => void;
}

const GRID =
  "grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-4";

/** One card per tracked character: frame, level, streak and a link to the profile. */
export function CharacterGrid({
  characters,
  loading,
  onAdd,
}: CharacterGridProps) {
  const t = useTranslations("Dashboard.Home.card");
  const locale = useLocale() as AppLocale;

  if (loading) {
    return (
      <div aria-busy="true" className={GRID}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-[236px] rounded-[32px]" />
        ))}
      </div>
    );
  }

  return (
    <div className={GRID}>
      {characters.map((character) => (
        <div key={character.id} data-reveal="" className="flex flex-col gap-2">
          <Link
            href={`/character/${encodeURIComponent(character.name)}`}
            className="group lift flex flex-1 flex-col gap-[18px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <div className="flex items-center gap-4">
              <ProfileFrame tier="none" size={72}>
                <VocationAvatar
                  vocation={character.vocation}
                  name={character.name}
                  photoUrl={character.photoUrl}
                  size="fill"
                />
              </ProfileFrame>
              <div className="min-w-0">
                <div
                  className="truncate font-display text-[24px] font-semibold tracking-[-0.015em] text-ink group-hover:underline"
                  style={DISPLAY_FONT}
                >
                  {character.name}
                </div>
                <div className="truncate text-[13px] text-ink-2">
                  {character.vocation || t("unknownVocation")} ·{" "}
                  {character.world}
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-[18px] bg-paper-3 px-3.5 py-3">
                <dt className="text-[12px] text-ink-2">{t("level")}</dt>
                <dd
                  className="mt-0.5 font-display text-[28px] font-semibold leading-none text-ink [font-variant-numeric:lining-nums]"
                  style={DISPLAY_FONT}
                >
                  {formatNumber(character.level, locale)}
                </dd>
              </div>
              <div className="rounded-[18px] bg-paper-3 px-3.5 py-3">
                <dt className="text-[12px] text-ink-2">{t("streak")}</dt>
                <dd
                  className="mt-0.5 font-display text-[28px] font-semibold leading-none text-ink [font-variant-numeric:lining-nums]"
                  style={DISPLAY_FONT}
                >
                  {t("streakDays", { days: character.streak ?? 0 })}
                </dd>
              </div>
            </dl>

            <span className="text-[13px] font-medium text-brand-text">
              {t("viewProfile")} →
            </span>
          </Link>
          <RemoveCharacter character={character} />
          {character.hasPreviousOwnerData && (
            <PreviousOwnerNotice characterId={character.id} />
          )}
        </div>
      ))}

      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="flex min-h-[200px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[32px] bg-paper-3 text-[14px] font-medium text-ink-2 transition-colors hover:bg-paper-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-11 items-center justify-center rounded-full bg-paper-2 text-ink shadow-[var(--shadow)]"
          >
            <PlusIcon size={18} />
          </span>
          {t("add")}
        </button>
      )}
    </div>
  );
}

const DANGER_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-danger px-5 text-[14px] font-semibold text-paper transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-not-allowed disabled:opacity-60";
const SECONDARY_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-paper-3 px-4 text-[14px] text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60";

/** Releases the character from the account, after a confirmation. */
function RemoveCharacter({ character }: { character: Character }) {
  const t = useTranslations("Dashboard.Home.card.remove");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      const result = await removeCharacterAction(character.id).catch(() => ({
        ok: false,
      }));
      if (!result.ok) {
        toast.error(t("failed"));
        return;
      }
      toast.success(t("done", { name: character.name }));
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["user"] });
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="cursor-pointer self-center text-[13px] text-danger underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
      >
        {t("button")}
      </button>
      <ConfirmDeleteDialog
        open={open}
        onOpenChange={setOpen}
        title={t("confirmTitle", { name: character.name })}
        body={t("confirmBody")}
        confirmLabel={t("confirm")}
        cancelLabel={t("cancel")}
        pending={pending}
        onConfirm={remove}
      />
    </>
  );
}

/**
 * Shown when a character came with an earlier owner's data (a Char Bazaar
 * purchase). Nothing is removed until the owner confirms here.
 */
function PreviousOwnerNotice({ characterId }: { characterId: string }) {
  const t = useTranslations("Dashboard.Home.card.previousOwner");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(false);
  const [pending, startTransition] = useTransition();

  const clear = () =>
    startTransition(async () => {
      const result = await clearPreviousOwnerDataAction(characterId, {
        history,
      }).catch(() => ({ ok: false }));
      if (!result.ok) {
        toast.error(t("failed"));
        return;
      }
      toast.success(t("done"));
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["user"] });
    });

  return (
    <div className="flex flex-col gap-3 rounded-[24px] bg-paper-3 px-5 py-4">
      <div>
        <p className="text-[14px] font-medium text-ink">{t("title")}</p>
        <p className="mt-0.5 text-[13px] text-ink-2">{t("body")}</p>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(SECONDARY_BUTTON, "self-start bg-paper-2")}
      >
        {t("button")}
      </button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader className="pr-10">
            <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
              {t("confirmTitle")}
            </DialogTitle>
            <DialogDescription className="text-[14px] text-ink-2">
              {t("confirmBody")}
            </DialogDescription>
          </DialogHeader>
          <label
            htmlFor={`clear-history-${characterId}`}
            className="flex cursor-pointer items-start gap-3 rounded-[16px] bg-paper-3 px-4 py-3"
          >
            <Checkbox
              id={`clear-history-${characterId}`}
              checked={history}
              onCheckedChange={(value) => setHistory(value === true)}
              disabled={pending}
              className="mt-0.5"
            />
            <span>
              <span className="block text-[14px] font-medium text-ink">
                {t("historyLabel")}
              </span>
              <span className="mt-0.5 block text-[13px] text-ink-2">
                {t("historyHint")}
              </span>
            </span>
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={pending}
              className={SECONDARY_BUTTON}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={clear}
              disabled={pending}
              className={DANGER_BUTTON}
            >
              {pending && (
                <SpinnerGapIcon
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              {t("confirm")}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
