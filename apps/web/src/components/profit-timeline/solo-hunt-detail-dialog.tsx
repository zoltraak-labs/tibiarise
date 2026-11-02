"use client";

import { TrashIcon } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  formatDuration,
  formatShortDate,
} from "@/components/party/party-format";
import type { UnifiedProfitEntry } from "@/domains/profit/unified-profit";
import { type AppLocale, formatNumber } from "@/lib/format";
import { useDeleteProfitEntry } from "@/queries/profit-manager.queries";

interface SoloHuntDetailDialogProps {
  entry: UnifiedProfitEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function SoloHuntDetailDialog({
  entry,
  open,
  onOpenChange,
  onDeleted,
}: SoloHuntDetailDialogProps) {
  const t = useTranslations("Dashboard.ProfitManagerPage");
  const locale = useLocale() as AppLocale;
  const deleteEntry = useDeleteProfitEntry();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (entry?.type !== "solo") return null;

  const handleDelete = async () => {
    try {
      const response = await deleteEntry.mutateAsync(entry.id);
      if (response.success) {
        setConfirmDelete(false);
        onOpenChange(false);
        onDeleted?.();
      }
    } catch {
      // Handled in mutation toast
    }
  };

  const withGoldCost = (
    count: number | null | undefined,
    goldCost: number | undefined,
  ) => {
    const gold = `${formatNumber(goldCost ?? 0, locale)} gp`;
    return count === null || count === undefined
      ? gold
      : `${formatNumber(count, locale)} · ${gold}`;
  };

  const detailRows = [
    {
      label: t("detail.date"),
      value: formatShortDate(entry.huntDate, locale),
    },
    {
      label: t("detail.duration"),
      value: entry.huntDuration ? formatDuration(entry.huntDuration) : "—",
    },
    {
      label: t("detail.gross"),
      value: `${formatNumber(entry.grossProfit, locale)} gp`,
    },
    {
      label: t("detail.preyCards"),
      value: withGoldCost(entry.meta.preyWildcards, entry.meta.preyCardsUsed),
    },
    {
      label: t("detail.boost"),
      value: withGoldCost(entry.meta.boostTibiaCoins, entry.meta.boostsValue),
    },
    {
      label: t("detail.tcPrice"),
      value:
        (entry.meta.tibiaCoinValue ?? 0) > 0
          ? `${formatNumber(entry.meta.tibiaCoinValue ?? 0, locale)} gp`
          : "—",
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[28px] sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
            {entry.huntName}
          </DialogTitle>
          <DialogDescription className="text-[13px] text-ink-3">
            {t("detail.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-[20px] bg-paper-3 p-4">
          <div className="text-[12px] text-ink-3">{t("detail.netProfit")}</div>
          <div
            className={`font-display text-[28px] font-semibold tracking-[-0.02em] [font-variant-numeric:lining-nums] ${
              entry.netProfit < 0
                ? "text-danger"
                : "text-[var(--voc-text,#7fe3ac)]"
            }`}
          >
            {entry.netProfit > 0 ? "+" : ""}
            {formatNumber(entry.netProfit, locale)} gp
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-2.5">
          {detailRows.map((row) => (
            <div
              key={row.label}
              className="rounded-[16px] bg-paper-3/60 p-3 [font-variant-numeric:tabular-nums]"
            >
              <dt className="text-[11px] text-ink-3">{row.label}</dt>
              <dd className="mt-0.5 truncate text-[13px] font-medium text-ink">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex items-center justify-between gap-3 pt-2">
          {confirmDelete ? (
            <div className="flex w-full items-center justify-end gap-2">
              <span className="text-[12px] text-ink-3">
                {t("detail.confirm")}
              </span>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="h-9 cursor-pointer rounded-full px-3 text-[13px] text-ink-2 hover:text-ink"
              >
                {t("detail.cancel")}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleteEntry.isPending}
                className="h-9 cursor-pointer rounded-full bg-danger px-4 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {deleteEntry.isPending
                  ? t("detail.deleting")
                  : t("detail.delete")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] text-danger hover:bg-danger/10"
            >
              <TrashIcon className="size-4" />
              {t("detail.delete")}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
