"use client";

import { CaretRightIcon, TrashIcon } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@tibiarise/ui";
import { useSetAtom } from "jotai";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import {
  formatDuration,
  formatShortDate,
} from "@/components/party/party-format";
import { type AppLocale, formatGoldKk, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  type ProfitEntry,
  useDeleteProfitEntry,
  useProfitHistory,
} from "@/queries/profit-manager.queries";
import { profitHistoryStore } from "@/stores/profit-history.store";

type Period = "week" | "month" | "year" | "all";

const PERIOD_DAYS: Record<Period, number | null> = {
  week: 7,
  month: 30,
  year: 365,
  all: null,
};

const PAGE_SIZE = 15;

function inPeriod(entry: ProfitEntry, period: Period) {
  const days = PERIOD_DAYS[period];
  if (days === null) return true;
  const from = Date.now() - days * 24 * 60 * 60 * 1000;
  return new Date(entry.huntDate).getTime() >= from;
}

/**
 * Hunts of the selected character: only the main columns, newest first.
 * A click on a row opens the full detail (TC price, Prey, boost, delete).
 */
export const ProfitTable = ({ character }: { character: string }) => {
  const t = useTranslations("Dashboard.ProfitManagerPage");
  const locale = useLocale() as AppLocale;
  const { data: history, refetch: refetchHistory } =
    useProfitHistory(character);
  const setFiltered = useSetAtom(profitHistoryStore);
  const deleteEntry = useDeleteProfitEntry();

  const [period, setPeriod] = useState<Period>("month");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<ProfitEntry | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const rows = useMemo(
    () =>
      (history ?? [])
        .filter((entry) => inPeriod(entry, period))
        .sort(
          (a, b) =>
            new Date(b.huntDate).getTime() - new Date(a.huntDate).getTime(),
        ),
    [history, period],
  );

  useEffect(() => {
    setFiltered({ history: rows });
  }, [rows, setFiltered]);

  const closeDetail = () => {
    setSelected(null);
    setConfirmDelete(false);
  };

  const handleDelete = async () => {
    if (!selected) return;
    try {
      const response = await deleteEntry.mutateAsync(selected.id);
      if (response.success) {
        refetchHistory();
        closeDetail();
      }
    } catch {
      // Surfaced to the user via useDeleteProfitEntry's onError toast.
    }
  };

  const periods: { key: Period; label: string }[] = [
    { key: "week", label: t("periods.week") },
    { key: "month", label: t("periods.month") },
    { key: "year", label: t("periods.year") },
    { key: "all", label: t("periods.all") },
  ];

  const withGoldCost = (count: number | null, goldCost: string) => {
    const gold = `${formatNumber(Number(goldCost), locale)} gp`;
    return count === null || count === undefined
      ? gold
      : `${formatNumber(count, locale)} · ${gold}`;
  };

  const detailRows = selected
    ? [
        {
          label: t("detail.date"),
          value: formatShortDate(selected.huntDate, locale),
        },
        {
          label: t("detail.duration"),
          value: selected.huntDuration
            ? formatDuration(selected.huntDuration)
            : "—",
        },
        {
          label: t("detail.gross"),
          value: `${formatNumber(Number(selected.profit), locale)} gp`,
        },
        // preyCardsUsed / boostsValue hold the gold cost. The counts were
        // only stored later, so older entries show the cost alone.
        {
          label: t("detail.preyCards"),
          value: withGoldCost(selected.preyWildcards, selected.preyCardsUsed),
        },
        {
          label: t("detail.boost"),
          value: withGoldCost(selected.boostTibiaCoins, selected.boostsValue),
        },
        {
          label: t("detail.tcPrice"),
          value:
            Number(selected.tibiaCoinValue) > 0
              ? `${formatNumber(Number(selected.tibiaCoinValue), locale)} gp`
              : "—",
        },
      ]
    : [];

  return (
    <section
      data-reveal=""
      aria-labelledby="profit-hunts"
      className="rounded-[32px] bg-paper-2 p-4 shadow-[var(--shadow)] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <h2
          id="profit-hunts"
          className="text-[18px] font-semibold tracking-[-0.02em] text-ink"
        >
          {t("table.title")}
        </h2>
        <fieldset className="flex flex-wrap gap-0.5 rounded-full bg-paper-3 p-1">
          <legend className="sr-only">{t("periods.label")}</legend>
          {periods.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={period === option.key}
              onClick={() => {
                setPeriod(option.key);
                setVisible(PAGE_SIZE);
              }}
              className={cn(
                "h-11 cursor-pointer whitespace-nowrap rounded-full px-3.5 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-brand sm:h-[34px]",
                period === option.key
                  ? "bg-paper-2 font-medium text-ink"
                  : "text-ink-2 hover:text-ink",
              )}
            >
              {option.label}
            </button>
          ))}
        </fieldset>
      </div>

      {rows.length === 0 ? (
        <p className="py-10 text-center text-[14px] text-ink-2">
          {t("table.emptyPeriod")}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-[14px]">
            <caption className="sr-only">{t("table.caption")}</caption>
            <thead>
              <tr className="text-left text-[12px] text-ink-2">
                <th scope="col" className="px-3.5 pb-2 font-medium">
                  {t("table.headers.name")}
                </th>
                <th scope="col" className="px-3.5 pb-2 font-medium">
                  {t("table.headers.date")}
                </th>
                <th
                  scope="col"
                  className="hidden px-3.5 pb-2 font-medium sm:table-cell"
                >
                  {t("table.headers.duration")}
                </th>
                <th scope="col" className="px-3.5 pb-2 text-right font-medium">
                  {t("table.headers.netProfit")}
                </th>
                <th scope="col" className="w-8 pb-2">
                  <span className="sr-only">{t("table.headers.actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, visible).map((entry, index) => {
                const net = Number(entry.netProfit);
                return (
                  <tr
                    key={entry.id}
                    className={cn(
                      "relative transition-colors hover:bg-paper-4 [&>td:first-child]:rounded-l-[14px] [&>td:last-child]:rounded-r-[14px]",
                      index % 2 === 0 && "bg-paper-3",
                    )}
                  >
                    <td className="max-w-[220px] px-3.5 py-3 font-medium text-ink">
                      <button
                        type="button"
                        onClick={() => setSelected(entry)}
                        aria-label={t("table.open", {
                          hunt: entry.huntName || t("table.untitled"),
                        })}
                        className="block w-full cursor-pointer truncate text-left after:absolute after:inset-0 after:rounded-[14px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-brand"
                      >
                        {entry.huntName || t("table.untitled")}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-ink-2">
                      {formatShortDate(entry.huntDate, locale)}
                    </td>
                    <td className="hidden whitespace-nowrap px-3.5 py-3 text-ink-2 sm:table-cell">
                      {entry.huntDuration
                        ? formatDuration(entry.huntDuration)
                        : "—"}
                    </td>
                    <td
                      className={cn(
                        "whitespace-nowrap px-3.5 py-3 text-right font-semibold [font-variant-numeric:tabular-nums]",
                        net < 0 ? "text-danger" : "text-brand-text",
                      )}
                    >
                      {formatGoldKk(net, locale)}
                    </td>
                    <td className="py-3 pr-3 text-ink-2">
                      <CaretRightIcon size={14} aria-hidden="true" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length > visible && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE_SIZE)}
                className="h-11 cursor-pointer rounded-full bg-paper-3 px-4 text-[13px] text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-brand"
              >
                {t("table.showMore", { count: rows.length - visible })}
              </button>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => !open && closeDetail()}
      >
        <DialogContent className="rounded-[28px] sm:max-w-[440px]">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle
                  className="font-display text-[26px] font-semibold tracking-[-0.015em] text-ink"
                  style={DISPLAY_FONT}
                >
                  {selected.huntName || t("table.untitled")}
                </DialogTitle>
                <DialogDescription className="text-[14px] text-ink-2">
                  {t("detail.description")}
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-[20px] bg-paper-3 p-4">
                <div className="text-[13px] text-ink-2">{t("detail.net")}</div>
                <div
                  className={cn(
                    "font-display text-[34px] font-semibold leading-tight [font-variant-numeric:lining-nums]",
                    Number(selected.netProfit) < 0
                      ? "text-danger"
                      : "text-brand-text",
                  )}
                  style={DISPLAY_FONT}
                >
                  {formatGoldKk(Number(selected.netProfit), locale)}
                </div>
                <div className="text-[13px] text-ink-2 [font-variant-numeric:tabular-nums]">
                  {formatNumber(Number(selected.netProfit), locale)} gp
                </div>
              </div>

              <dl className="flex flex-col gap-1">
                {detailRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 rounded-[14px] px-4 py-2.5 text-[14px] odd:bg-paper-3"
                  >
                    <dt className="text-ink-2">{row.label}</dt>
                    <dd className="font-medium text-ink [font-variant-numeric:tabular-nums]">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {confirmDelete ? (
                <div className="flex flex-col gap-3 rounded-[20px] bg-paper-3 p-4">
                  <p className="text-[13px] text-ink">
                    {t("table.deleteModal.description")}
                  </p>
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-11 cursor-pointer rounded-full bg-paper-2 px-4 text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      {t("table.deleteModal.cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleteEntry.isPending}
                      className="h-11 cursor-pointer rounded-full bg-danger px-4 text-[14px] font-semibold text-paper focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-60"
                    >
                      {t("table.deleteModal.confirm")}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 self-start rounded-full border-[1.5px] border-danger px-4 text-[14px] text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <TrashIcon size={14} aria-hidden="true" />
                  {t("detail.delete")}
                </button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
};
