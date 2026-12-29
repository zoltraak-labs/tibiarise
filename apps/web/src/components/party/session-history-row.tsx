"use client";

import { CopyIcon } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { calculateSessionSplitState } from "@/domains/party-tracking/player-mapping";
import { type AppLocale, formatNumber } from "@/lib/format";
import type { PlayerData } from "@/services/loot-split/parse-players-data";
import { PlayerBreakdownTable } from "../loot-split/player-breakdown-table";
import { formatShortDate } from "./party-format";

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
    // Collapsed View: keeps today's compact From -> To -> Amount summary rows
    if (transfersData.transfers.length === 0) {
      return (
        <div
          className="grid items-center px-5 py-2 transition-colors hover:bg-paper-3"
          style={{ gridTemplateColumns: "1fr 1fr 1fr 32px 1fr 100px" }}
        >
          <div className="text-[14px] font-medium text-ink">
            {session.huntName}
          </div>
          <div className="text-[13px] text-ink-2">{date}</div>
          <div className="col-span-4 flex items-center gap-2 text-[13px] text-ink-2">
            {t("balance.noTransfersNeeded")}
            <button
              type="button"
              aria-expanded="false"
              onClick={() => setIsExpanded(true)}
              className="ml-auto inline-flex min-h-11 cursor-pointer items-center rounded-full bg-paper-3 px-4 font-sans text-[13px] text-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
            >
              {t("balance.adjust")}
            </button>
          </div>
        </div>
      );
    }

    return (
      <>
        {transfersData.transfers.map((tf, ti) => (
          <div
            key={ti}
            className="grid items-center px-5 py-2 transition-colors hover:bg-paper-3"
            style={{ gridTemplateColumns: "1fr 1fr 1fr 32px 1fr 100px" }}
          >
            <div className="text-[14px] font-medium text-ink">
              {ti === 0 ? session.huntName : ""}
            </div>
            <div className="text-[13px] text-ink-2">{ti === 0 ? date : ""}</div>
            <div className="text-[14px] text-ink-2">{tf.from}</div>
            <div className="flex items-center justify-center">
              <svg
                width="11"
                height="11"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                className="text-ink-3"
                aria-hidden="true"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="13 6 19 12 13 18" />
              </svg>
            </div>
            <div className="text-[14px] text-ink-2">{tf.to}</div>
            <div className="flex items-center justify-end gap-2 text-right text-[14px] font-medium text-ink tabular-nums">
              {formatNumber(tf.amount, locale)}
              {ti === 0 && (
                <button
                  type="button"
                  aria-expanded="false"
                  onClick={() => setIsExpanded(true)}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-paper-3 px-4 font-sans text-[13px] font-normal text-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
                >
                  {t("balance.adjust")}
                </button>
              )}
            </div>
          </div>
        ))}
      </>
    );
  }

  // Expanded View
  return (
    <div ref={expandedRef} className="flex flex-col gap-4 p-5">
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
          className="flex min-h-11 cursor-pointer items-center gap-1 rounded-full text-[12px] text-brand-text hover:underline focus-visible:outline-2 focus-visible:outline-brand"
        >
          {t("balance.collapse")}
          <svg
            width="12"
            height="12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4.5 15.75l7.5-7.5 7.5 7.5"
            />
          </svg>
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
