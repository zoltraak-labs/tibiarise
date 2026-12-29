"use client";

import { CopyIcon } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { calculateSessionSplitState } from "@/domains/party-tracking/player-mapping";
import { type AppLocale, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PlayerData } from "@/services/loot-split/parse-players-data";
import { PlayerBreakdownTable } from "../loot-split/player-breakdown-table";
import { formatShortDate } from "./party-format";

/** Columns shared with the history header: hunt, from, →, to, amount, button. */
export const HISTORY_GRID =
  "grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_24px_minmax(0,1fr)_110px_136px] gap-x-3";

const DETAILS_BUTTON =
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full bg-paper-4 px-4 text-[13px] text-ink focus-visible:outline-2 focus-visible:outline-brand";

interface SessionHistoryRowProps {
  session: {
    huntName: string;
    huntDate: string;
    players: PlayerData[];
  };
  /** Opens this hunt's split and scrolls to it. */
  defaultExpanded?: boolean;
}

export function SessionHistoryRow({
  session,
  defaultExpanded = false,
}: SessionHistoryRowProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const locale = useLocale() as AppLocale;
  const date = formatShortDate(session.huntDate, locale);

  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const expandedRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (defaultExpanded) {
      expandedRef.current?.scrollIntoView({ block: "center" });
    }
  }, [defaultExpanded]);
  const [removedNames, setRemovedNames] = useState<string[]>([]);
  const [expenses, setExpenses] = useState<Record<string, number>>({});

  const {
    activePlayers: activePlayersData,
    removedPlayers: removedPlayersData,
    transfersData,
    fairShare,
  } = calculateSessionSplitState(session.players, removedNames, expenses);

  const handleToggleRemove = (name: string) => {
    setRemovedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    );
  };

  const handleExpenseChange = (name: string, value: number) => {
    setExpenses((prev) => ({ ...prev, [name]: value }));
  };

  if (!isExpanded) {
    const { transfers } = transfersData;
    return (
      // One block per hunt, striped, so its transfers read as a group.
      <div
        className={cn(
          HISTORY_GRID,
          "items-start rounded-[18px] px-4 py-3 odd:bg-paper-3",
        )}
      >
        <div className="flex min-h-11 flex-col justify-center">
          <span className="text-[14px] font-semibold text-ink">
            {session.huntName}
          </span>
          <span className="text-[12px] text-ink-2">{date}</span>
        </div>
        <ul className="col-span-4 grid grid-cols-subgrid gap-x-3">
          {transfers.length === 0 ? (
            <li className="col-span-4 flex min-h-11 items-center text-[13px] text-ink-2">
              {t("balance.noTransfersNeeded")}
            </li>
          ) : (
            transfers.map((tf) => (
              <li
                key={`${tf.from}-${tf.to}`}
                className="col-span-4 grid min-h-11 grid-cols-subgrid items-center text-[14px]"
              >
                <span className="text-ink">{tf.from}</span>
                <span aria-hidden="true" className="text-center text-ink-3">
                  →
                </span>
                <span className="text-ink">{tf.to}</span>
                <span className="text-right font-semibold text-ink tabular-nums">
                  {formatNumber(tf.amount, locale)}
                </span>
              </li>
            ))
          )}
        </ul>
        <button
          type="button"
          aria-expanded="false"
          onClick={() => setIsExpanded(true)}
          className={cn(DETAILS_BUTTON, "justify-self-end")}
        >
          {t("balance.adjust")}
        </button>
      </div>
    );
  }

  // Expanded View
  return (
    <div
      ref={expandedRef}
      className="flex flex-col gap-4 rounded-[18px] p-4 ring-1 ring-brand/40"
    >
      {/* Session info / Header line */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-[16px] font-medium text-ink">
            {session.huntName}
          </h4>
          <p className="text-[13px] text-ink-2">{date}</p>
        </div>
        <button
          type="button"
          onClick={() => setIsExpanded(false)}
          aria-expanded="true"
          className={DETAILS_BUTTON}
        >
          {t("balance.collapse")}
        </button>
      </div>

      {/* Player breakdown table */}
      <PlayerBreakdownTable
        activePlayers={activePlayersData}
        removedPlayers={removedPlayersData}
        fairShare={fairShare}
        expenses={expenses}
        onToggleRemove={handleToggleRemove}
        onExpenseChange={handleExpenseChange}
      />

      {/* Recalculated transfers list for this session */}
      <div className="rounded-[20px] bg-paper-3 p-4">
        <div className="mb-3 text-[13px] font-medium text-ink-2">
          {t("balance.adjustedTransfers")}
        </div>
        {transfersData.transfers.length === 0 ? (
          <div className="text-[13px] text-ink-2">
            {t("balance.noTransfersNeeded")}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {transfersData.transfers.map((tf, i) => (
              <div
                key={i}
                className="flex flex-wrap items-center gap-3 rounded-[14px] bg-paper-2 px-4 py-2.5 text-[14px]"
              >
                <div className="text-[14px] font-medium text-danger">
                  {tf.from}
                </div>
                <div className="flex items-center gap-1.5 text-[13px] text-ink-2">
                  <span className="sr-only">{t("balance.pays")}</span>
                  <span
                    aria-hidden="true"
                    className="rounded-full bg-paper-3 px-2.5 py-0.5 font-medium text-[13px] text-ink tabular-nums"
                  >
                    {formatNumber(tf.amount, locale)}
                  </span>
                  <span className="sr-only">
                    {formatNumber(tf.amount, locale)}
                  </span>
                  <span aria-hidden="true">→</span>
                </div>
                <div className="text-[14px] font-medium text-brand-text">
                  {tf.to}
                </div>
                <button
                  type="button"
                  aria-label={t("balance.copyTransfer")}
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `transfer ${tf.amount} to ${tf.to}`,
                    );
                    toast.info(t("balance.copied"));
                  }}
                  className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 font-mono text-[12px] text-ink-2 hover:bg-paper-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <CopyIcon size={14} aria-hidden="true" />
                  transfer {tf.amount} to {tf.to}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
