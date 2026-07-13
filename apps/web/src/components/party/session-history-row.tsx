"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { calculateTransfers } from "@/services/loot-split/calculate-transfer";
import type { PlayerData } from "@/services/loot-split/parse-players-data";
import { PlayerBreakdownTable } from "../loot-split/player-breakdown-table";

interface SessionHistoryRowProps {
  session: {
    huntName: string;
    huntDate: string;
    players: PlayerData[];
  };
}

export function SessionHistoryRow({ session }: SessionHistoryRowProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const locale = useLocale();

  const [isExpanded, setIsExpanded] = useState(false);
  const [removedNames, setRemovedNames] = useState<string[]>([]);
  const [expenses, setExpenses] = useState<Record<string, number>>({});

  // Partition players into active (enabled) and removed
  const activePlayersData = session.players
    .filter((p) => !removedNames.includes(p.name))
    .map((p) => {
      const exp = expenses[p.name] || 0;
      return {
        ...p,
        enabled: true,
        balance: p.balance - exp,
      };
    });

  const removedPlayersData = session.players
    .filter((p) => removedNames.includes(p.name))
    .map((p) => ({
      ...p,
      enabled: false,
    }));

  // Recompute transfers
  let transfersData = {
    transfers: [] as { from: string; to: string; amount: number }[],
    profitEach: 0,
  };
  if (activePlayersData.length > 0) {
    const playersForCalc = session.players.map((p) => {
      const isRemoved = removedNames.includes(p.name);
      const exp = isRemoved ? 0 : expenses[p.name] || 0;
      return {
        ...p,
        enabled: !isRemoved,
        balance: p.balance - exp,
      };
    });
    transfersData = calculateTransfers(playersForCalc);
  }

  const fairShare =
    activePlayersData.length > 0 ? Math.round(transfersData.profitEach) : 0;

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
          onClick={() => setIsExpanded(true)}
          className="grid items-center px-5 py-3 border-b border-border last:border-0 hover:bg-paper-3 transition-colors cursor-pointer"
          style={{ gridTemplateColumns: "1fr 1fr 1fr 32px 1fr 100px" }}
        >
          <div className="text-[12px] font-medium text-ink">
            {session.huntName}
          </div>
          <div className="font-mono text-[11px] text-ink-3">
            {new Date(session.huntDate).toLocaleDateString(locale)}
          </div>
          <div className="font-mono text-[11px] text-ink-4 col-span-4 italic flex items-center gap-2">
            {t("balance.noTransfersNeeded")}
            <span className="text-[9px] text-ink-4 not-italic bg-paper-3 border border-border px-1.5 py-0.5 rounded ml-auto">
              Click to edit
            </span>
          </div>
        </div>
      );
    }

    return (
      <>
        {transfersData.transfers.map((tf, ti) => (
          <div
            key={ti}
            onClick={() => setIsExpanded(true)}
            className="grid items-center px-5 py-3 border-b border-border last:border-0 hover:bg-paper-3 transition-colors cursor-pointer"
            style={{ gridTemplateColumns: "1fr 1fr 1fr 32px 1fr 100px" }}
          >
            <div className="text-[12px] font-medium text-ink">
              {ti === 0 ? session.huntName : ""}
            </div>
            <div className="font-mono text-[11px] text-ink-3">
              {ti === 0
                ? new Date(session.huntDate).toLocaleDateString(locale)
                : ""}
            </div>
            <div className="text-[12px] text-ink-2">{tf.from}</div>
            <div className="flex items-center justify-center">
              <svg
                width="11"
                height="11"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                className="text-ink-4"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="13 6 19 12 13 18" />
              </svg>
            </div>
            <div className="text-[12px] text-ink-2">{tf.to}</div>
            <div className="font-mono text-[12px] font-medium text-ink text-right flex items-center justify-end gap-2">
              {tf.amount.toLocaleString(locale)}
              {ti === 0 && (
                <span className="text-[9px] font-normal text-ink-4 bg-paper-3 border border-border px-1.5 py-0.5 rounded not-italic">
                  Edit
                </span>
              )}
            </div>
          </div>
        ))}
      </>
    );
  }

  // Expanded View
  return (
    <div className="border-b border-border last:border-0 p-5 bg-paper-2 flex flex-col gap-4">
      {/* Session info / Header line */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-[14px] font-medium text-ink">
            {session.huntName}
          </h4>
          <p className="font-mono text-[11px] text-ink-3">
            {new Date(session.huntDate).toLocaleDateString(locale)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsExpanded(false)}
          className="text-[11px] font-mono text-sage hover:underline cursor-pointer flex items-center gap-1"
        >
          Collapse Row
          <svg
            width="12"
            height="12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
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
      <div className="mt-2 bg-paper border border-border rounded-[var(--radius-sm)] p-4">
        <div className="font-mono text-[9px] text-ink-4 mb-3 uppercase tracking-[0.1em]">
          Session Transfers (Adjusted)
        </div>
        {transfersData.transfers.length === 0 ? (
          <div className="font-mono text-[11px] text-ink-3 italic">
            {t("balance.noTransfersNeeded")}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {transfersData.transfers.map((tf, i) => (
              <div
                key={i}
                className="flex items-center gap-3 bg-paper-3 border border-border rounded-[var(--radius-sm)] px-4 py-2 flex-wrap text-[12px]"
              >
                <div className="text-[13px] font-medium text-terra">
                  {tf.from}
                </div>
                <div className="font-mono text-[10px] text-ink-3 flex items-center gap-1">
                  pays
                  <span className="font-mono font-medium text-[11px] text-ink bg-paper border border-border px-2 py-0.5 rounded-full">
                    {tf.amount.toLocaleString(locale)}
                  </span>
                  to
                </div>
                <div className="text-[13px] font-medium text-sage">{tf.to}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
