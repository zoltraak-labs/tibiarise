"use client";

import { CopyIcon, WalletIcon } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { CountUp } from "@/components/shared/count-up";
import {
  prepareMappedHuntSessions,
  type StoredPlayerMappings,
} from "@/domains/party-tracking/player-mapping";
import { type AppLocale, formatGoldKk, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  type PartyMember,
  usePartyBalance,
  usePartyHuntSessions,
} from "@/queries/party.queries";
import {
  calculateTransfers,
  type Transfer,
} from "@/services/loot-split/calculate-transfer";
import { HISTORY_GRID, SessionHistoryRow } from "./session-history-row";

interface BalanceTabProps {
  partyId: string;
  period?: string;
  members?: PartyMember[];
  partyPlayerMappings?: StoredPlayerMappings | null;
  /** Hunt session to show already open in the history. */
  focusHuntId?: string;
}

export function BalanceTab({
  partyId,
  period,
  members = [],
  partyPlayerMappings,
  focusHuntId,
}: BalanceTabProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const locale = useLocale() as AppLocale;
  const fmt = (n: number) => formatGoldKk(n, locale);
  const { data: balance, isLoading: isBalanceLoading } = usePartyBalance(
    partyId,
    period,
  );
  const { data: sessions, isLoading: isSessionsLoading } = usePartyHuntSessions(
    partyId,
    period,
  );
  const [showHistory, setShowHistory] = useState(Boolean(focusHuntId));

  const isLoading = isBalanceLoading || isSessionsLoading;

  const toGold = (value: string | undefined) => {
    const num = parseInt(value ?? "", 10);
    return Number.isNaN(num) ? 0 : num;
  };
  const formatGold = (value: number) => formatNumber(value, locale);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin h-8 w-8 border-2 border-ink border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!balance) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[28px] bg-paper-2 p-12 shadow-[var(--shadow)]">
        <WalletIcon aria-hidden="true" className="mb-3 h-8 w-8 text-ink-3" />
        <p className="text-[15px] text-ink-2">{t("balance.noData")}</p>
      </div>
    );
  }

  // Compute per-session transfers + aggregate player data
  const { sessions: sessionsWithTransfers, aggregatePlayers } =
    prepareMappedHuntSessions(
      sessions ?? [],
      // Lets logs written under a former name count for the renamed member.
      members.map((member) => ({
        characterId: member.character.id,
        name: member.character.name,
        formerNames: member.character.formerNames,
      })),
      partyPlayerMappings,
    );
  const playersToProcess = aggregatePlayers;
  const totalTransfersData =
    playersToProcess.length > 0 ? calculateTransfers(playersToProcess) : null;

  const memberCount = playersToProcess.length;
  const profitSessions = parseInt(balance.netBalance || "0", 10);
  const profitDropsGold = parseInt(balance.totalDropsValue || "0", 10);
  const profitDropsTc = parseInt(balance.totalDropsValueTc || "0", 10);
  const profitTotal = profitSessions + profitDropsGold;
  const equalProfitGold =
    memberCount > 0 ? Math.floor(profitTotal / memberCount) : 0;
  const equalProfitTc =
    memberCount > 0 ? Math.floor(profitDropsTc / memberCount) : 0;
  const profitPerPlayer = playersToProcess
    .map((p) => ({
      name: p.name,
      profit: equalProfitGold,
      tc: equalProfitTc,
      pct: memberCount > 0 ? Math.round((1 / memberCount) * 100) : 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.info(t("balance.copied"));
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ── Summary strip ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: t("balance.totalLoot"),
            amount: toGold(balance.totalLoot),
            format: formatGold,
            sub: t("balance.sessionsCount", {
              count: balance.sessionCount,
            }),
            accent: false,
          },
          {
            label: t("balance.totalSupplies"),
            amount: toGold(balance.totalSupplies),
            format: formatGold,
            sub: null,
            accent: false,
          },
          {
            label: t("balance.netBalance"),
            amount: toGold(balance.netBalance),
            format: formatGold,
            sub: t("balance.fromHunts"),
            accent: true,
          },
          {
            label: t("balance.dropsValue"),
            amount: profitDropsGold,
            format: fmt,
            sub: t("balance.itemsCount", { count: balance.dropCount }),
            accent: true,
          },
        ].map((s) => (
          <div
            key={s.label}
            data-reveal=""
            className="rounded-[24px] bg-paper-2 px-[22px] py-5 shadow-[var(--shadow)]"
          >
            <div className="text-[13px] text-ink-2">{s.label}</div>
            <div
              className={`mt-1.5 font-display text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] [font-variant-numeric:lining-nums] ${s.accent ? "text-brand-text" : "text-ink"}`}
            >
              <CountUp value={s.amount} format={s.format} />
            </div>
            {s.sub && <div className="text-[13px] text-ink-2">{s.sub}</div>}
          </div>
        ))}
      </div>

      {/* ── Total profit callout ── */}
      <div
        data-reveal=""
        className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-brand-tint px-6 py-5"
      >
        <div>
          <div className="mb-1.5 text-[13px] text-brand-text">
            {t("balance.totalPartyProfit")}
          </div>
          <div className="font-display text-[34px] font-semibold tracking-[-0.03em] text-brand-text leading-none">
            {profitTotal > 0 ? "+" : ""}
            <CountUp
              value={profitTotal}
              format={(v) => formatNumber(v, locale)}
            />
          </div>
        </div>
        <div className="flex gap-6 text-right">
          {[
            [t("balance.hunts"), profitSessions],
            [t("balance.drops"), profitDropsGold],
          ].map(([k, v]) => (
            <div key={String(k)}>
              <div className="mb-1 text-[13px] text-brand-text">{k}</div>
              <div className="text-[15px] font-medium text-brand-text tabular-nums">
                +{fmt(Number(v))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Profit per Member ── */}
      {memberCount > 0 && (
        <div>
          <h3 className="mb-3 text-[18px] font-semibold tracking-[-0.02em] text-ink">
            {t("balance.profitPerMember")}
          </h3>
          <div
            data-reveal=""
            className="flex flex-col gap-1 overflow-x-auto rounded-[28px] bg-paper-2 p-3 shadow-[var(--shadow)]"
          >
            {profitPerPlayer.map((p, _i) => (
              <div
                key={p.name}
                className="grid items-center gap-4 rounded-[14px] px-4 py-3 odd:bg-paper-3"
                style={{
                  gridTemplateColumns:
                    "minmax(120px, 200px) 1fr minmax(100px, 160px)",
                }}
              >
                {/* Name + initial */}
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 flex-shrink-0 items-center justify-center rounded-full bg-brand-tint text-[13px] font-medium text-brand-text">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="truncate text-[15px] font-medium text-ink">
                    {p.name}
                  </div>
                </div>
                {/* Progress bar */}
                <div className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-4">
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${p.pct}%` }}
                    />
                  </div>
                  <span className="w-10 text-right text-[13px] text-ink-2 tabular-nums">
                    {p.pct}%
                  </span>
                </div>
                {/* Amount */}
                <div className="text-right">
                  <div className="text-[15px] font-medium text-brand-text tabular-nums">
                    {formatNumber(p.profit, locale)}
                  </div>
                  {p.tc > 0 && (
                    <div className="text-[12px] text-ink-2 tabular-nums">
                      +{formatNumber(p.tc, locale)} TC
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Settlement Transfers (total) ── */}
      {totalTransfersData && totalTransfersData.transfers.length > 0 && (
        <div>
          <h3 className="mb-3 text-[18px] font-semibold tracking-[-0.02em] text-ink">
            {t("balance.settlementTitle")}
          </h3>
          <div
            data-reveal=""
            className="flex flex-col gap-1 overflow-x-auto rounded-[28px] bg-paper-2 p-3 shadow-[var(--shadow)]"
          >
            <div
              className="grid min-w-[520px] px-4 pt-1 pb-1.5 text-[12px] font-medium text-ink-2"
              style={{ gridTemplateColumns: "1fr 32px 1fr 1fr" }}
            >
              <div>{t("balance.from")}</div>
              <div />
              <div>{t("balance.to")}</div>
              <div className="text-right">{t("balance.amount")}</div>
            </div>
            {totalTransfersData.transfers.map((tr: Transfer, i: number) => (
              <div
                key={`${tr.from}-${tr.to}-${i}`}
                className="grid min-w-[520px] items-center rounded-[14px] px-4 py-1.5 odd:bg-paper-3"
                style={{ gridTemplateColumns: "1fr 32px 1fr 1fr" }}
              >
                <div className="text-[15px] font-medium text-ink">
                  {tr.from}
                </div>
                <div className="flex items-center justify-center">
                  <svg
                    width="12"
                    height="12"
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
                <div className="text-[15px] text-ink-2">{tr.to}</div>
                <div className="flex items-center justify-end gap-2">
                  <span className="text-[15px] font-medium text-ink tabular-nums">
                    {formatNumber(tr.amount, locale)}
                  </span>
                  <button
                    type="button"
                    aria-label={t("balance.copyTransfer")}
                    onClick={() =>
                      copyToClipboard(`transfer ${tr.amount} to ${tr.to}`)
                    }
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] text-ink-2 hover:bg-paper-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
                  >
                    <CopyIcon size={14} aria-hidden="true" />
                    <span className="font-mono text-[12px]">
                      transfer {tr.amount} to {tr.to}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Sessions History (collapsible) ── */}
      {sessionsWithTransfers && sessionsWithTransfers.length > 0 && (
        <div>
          <button
            type="button"
            aria-expanded={showHistory}
            onClick={() => setShowHistory((v) => !v)}
            className="mb-3 flex min-h-11 cursor-pointer items-center gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-brand"
          >
            <svg
              width="12"
              height="12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
              className="text-ink-3 transition-transform duration-150"
              style={{
                transform: showHistory ? "rotate(90deg)" : "rotate(0deg)",
              }}
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
            <span className="text-[13px] font-medium text-ink">
              {t("balance.historyTitle")}
            </span>
            <span className="rounded-full bg-paper-3 px-2.5 py-0.5 text-[12px] text-ink-2">
              {t("balance.sessionsCount", {
                count: sessionsWithTransfers.length,
              })}
            </span>
          </button>

          {showHistory && (
            <div className="bg-paper-2 rounded-[28px] shadow-[var(--shadow)] overflow-x-auto">
              <div className="flex min-w-[720px] flex-col gap-1 p-3">
                <div
                  className={cn(
                    HISTORY_GRID,
                    "px-4 pt-2 pb-1 text-[12px] font-medium text-ink-2",
                  )}
                >
                  <div>{t("balance.session")}</div>
                  <div>{t("balance.from")}</div>
                  <div />
                  <div>{t("balance.to")}</div>
                  <div className="text-right">{t("balance.amount")}</div>
                </div>
                {sessionsWithTransfers
                  .sort(
                    (a, b) =>
                      new Date(b.huntDate).getTime() -
                      new Date(a.huntDate).getTime(),
                  )
                  .map((sh, si) => {
                    return (
                      <SessionHistoryRow
                        key={sh.id || si}
                        defaultExpanded={sh.id === focusHuntId}
                        session={{
                          huntName: sh.huntName,
                          huntDate: sh.huntDate,
                          players: sh.players,
                        }}
                      />
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
