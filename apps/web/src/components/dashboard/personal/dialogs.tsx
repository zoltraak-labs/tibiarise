"use client";

import { parseGroupedInteger } from "@tibiarise/shared";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import {
  saveExactXpAction,
  saveGoalAction,
} from "@/app/actions/personal-dashboard";
import { AddProfitEntry } from "@/components/profit-manager/add-profit-entry";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { PRIMARY, SECONDARY, useFormat } from "./shared";

export type DashboardDialog = "hunt" | "goal" | "xp" | null;

function Shell({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("Dashboard.Personal.dialog");
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={t("close")}
        className="max-h-[90dvh] overflow-y-auto sm:max-w-[460px]"
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <DialogHeader className="pr-10">
          <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
            {title}
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** One number the owner types, with the range it has to be in. */
function NumberForm({
  label,
  hint,
  error,
  submit,
  onSave,
  onClose,
  valid,
}: {
  label: string;
  hint: string;
  error: string;
  submit: string;
  valid: (value: number) => boolean;
  onSave: (value: number) => Promise<{ ok: boolean }>;
  onClose: () => void;
}) {
  const t = useTranslations("Dashboard.Personal.dialog");
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const value = parseGroupedInteger(text);
  const wrong = text !== "" && (value === null || !valid(value));

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (value === null || wrong) return;
        startTransition(async () => {
          const result = await onSave(value).catch(() => ({ ok: false }));
          setFailed(!result.ok);
          if (!result.ok) return;
          router.refresh();
          onClose();
        });
      }}
    >
      <label htmlFor={id} className="text-[13px] text-ink-2">
        {label}
      </label>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-invalid={wrong}
        aria-describedby={`${id}-hint`}
        className={cn(
          "h-11 w-full rounded-full bg-paper-3 px-4 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand",
          wrong && "ring-2 ring-danger",
        )}
      />
      <p
        id={`${id}-hint`}
        className={cn(
          "text-xs",
          wrong || failed ? "text-danger" : "text-ink-2",
        )}
      >
        {failed ? t("failed") : wrong ? error : hint}
      </p>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={SECONDARY}>
          {t("cancel")}
        </button>
        <button
          type="submit"
          disabled={pending || value === null || wrong}
          className={PRIMARY}
        >
          {submit}
        </button>
      </div>
    </form>
  );
}

export function DashboardDialogs({
  open,
  onClose,
  characterId,
  level,
  xpRange,
}: {
  open: DashboardDialog;
  onClose: () => void;
  characterId: string;
  level: number;
  xpRange: { min: number; max: number } | null;
}) {
  const t = useTranslations("Dashboard.Personal.dialog");
  const format = useFormat();
  const router = useRouter();
  const range = xpRange && {
    level: format.number(level),
    min: format.number(xpRange.min),
    max: format.number(xpRange.max),
  };

  return (
    <>
      <Shell open={open === "hunt"} onClose={onClose} title={t("hunt")}>
        <AddProfitEntry
          character={characterId}
          setIsDialogOpen={(next) => {
            if (next) return;
            onClose();
            router.refresh();
          }}
        />
      </Shell>
      <Shell
        open={open === "goal"}
        onClose={onClose}
        title={t("goalTitle")}
        description={t("goalBody")}
      >
        <NumberForm
          label={t("goalLabel")}
          hint={t("goalError", { level: format.number(level) })}
          error={t("goalError", { level: format.number(level) })}
          submit={t("goalSave")}
          valid={(value) => value > level && value <= 10_000}
          onSave={(value) => saveGoalAction({ characterId, level: value })}
          onClose={onClose}
        />
      </Shell>
      {xpRange && range && (
        <Shell
          open={open === "xp"}
          onClose={onClose}
          title={t("xpTitle")}
          description={t("xpBody")}
        >
          <NumberForm
            label={t("xpLabel")}
            hint={t("xpRange", range)}
            error={t("xpError", range)}
            submit={t("xpSave")}
            valid={(value) => value >= xpRange.min && value <= xpRange.max}
            onSave={(value) => saveExactXpAction({ characterId, xp: value })}
            onClose={onClose}
          />
        </Shell>
      )}
    </>
  );
}
