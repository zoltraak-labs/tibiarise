"use client";

import { DotsThreeIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  clearPreviousOwnerDataAction,
  removeCharacterAction,
} from "@/app/actions/character-ownership";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const DANGER_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-danger px-5 text-[14px] font-semibold text-paper transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-not-allowed disabled:opacity-60";
const SECONDARY_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-paper-3 px-4 text-[14px] text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60";

/** The character card's menu: releasing it from the account, after a confirmation. */
export function CharacterMenu({
  character,
}: {
  character: { id: string; name: string };
}) {
  const t = useTranslations("Dashboard.Home.card.remove");
  const queryClient = useQueryClient();
  const router = useRouter();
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
      router.refresh();
      await queryClient.invalidateQueries({ queryKey: ["user"] });
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("menu", { name: character.name })}
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-paper-3 text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <DotsThreeIcon size={20} weight="bold" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setOpen(true)}
          >
            {t("button")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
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
export function PreviousOwnerNotice({ characterId }: { characterId: string }) {
  const t = useTranslations("Dashboard.Home.card.previousOwner");
  const queryClient = useQueryClient();
  const router = useRouter();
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
      router.refresh();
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
