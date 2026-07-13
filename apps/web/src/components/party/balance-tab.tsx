"use client";

import { CopyIcon, WalletIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { usePartyBalance, usePartyHuntSessions } from "@/queries/party.queries";
import { calculateTransfers } from "@/services/loot-split/calculate-transfer";
import {
  type PlayerData,
  parseSessionData,
} from "@/services/loot-split/parse-players-data";
import { SessionHistoryRow } from "./session-history-row";

interface BalanceTabProps {
  partyId: string;
  period?: string;
}

function fmt(n: number) {
  if (n >= 1_000_000_000)
    return `${(n / 1_000_000_000).toFixed(2).replace(/\.?0+$/, "")}B`;
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}kk`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return n.toLocaleString("en-US");
}

export function BalanceTab({ partyId, period }: BalanceTabProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const locale = useLocale();
  const { data: balance, isLoading: isBalanceLoading } = usePartyBalance(
    partyId,
    period,
  );
  const { data: sessions, isLoading: isSessionsLoading } = usePartyHuntSessions(
    partyId,
    period,
  );
  const [showHistory, setShowHistory] = useState(false);

  const isLoading = isBalanceLoading || isSessionsLoading;

  const formatGold = (value: string | undefined) => {
    if (!value) return "0";
    const num = parseInt(value, 10);
    if (Number.isNaN(num)) return "0";
    return num.toLocaleString(locale);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin h-8 w-8 border-2 border-ink border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!balance) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border border-dashed border-border rounded-md bg-paper-2">
        <WalletIcon className="h-8 w-8 text-ink-4 mb-3" />
        <p className="font-mono text-[12px] text-ink-3">
          {t("balance.noData")}
        </p>
      </div>
    );
  }

  // Compute per-session transfers + aggregate player data
  const aggregatePlayerData: Record<string, any> = {};
  const sessionsWithTransfers = sessions
    ?.map((session) => {
      if (!session.rawSessionData) return null;
      const parsed = parseSessionData(session.rawSessionData);
      if (typeof parsed === "string") return null;

      parsed.players = parsed.players.reduce((acc, player) => {
        const mappings = session.playerMappings as
          | Record<string, string>
          | undefined;
        const mappedName = mappings?.[player.name] || player.name;
        const existing = acc.find((p) => p.name === mappedName);
        if (existing) {
          existing.loot += player.loot;
          existing.supplies += player.supplies;
          existing.balance += player.balance;
          existing.damage += player.damage;
          existing.healing += player.healing;
        } else {
          acc.push({ ...player, name: mappedName });
        }
        return acc;
      }, [] as PlayerData[]);

      parsed.players.forEach((player) => {
        if (!aggregatePlayerData[player.name]) {
          aggregatePlayerData[player.name] = {
            name: player.name,
            balance: 0,
            enabled: true,
          };
        }
        aggregatePlayerData[player.name].balance += player.balance;
      });

      const transfers = calculateTransfers(parsed.players);
      return { ...session, transfersData: transfers };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);

  const playersToProcess = Object.values(aggregatePlayerData);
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
      <div className="bg-paper-2 border border-border rounded-md grid grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: t("balance.totalLoot"),
            value: formatGold(balance.totalLoot),
            sub: `${balance.sessionCount} sessions`,
            accent: false,
          },
          {
            label: t("balance.totalSupplies"),
            value: formatGold(balance.totalSupplies),
            sub: null,
            accent: false,
          },
          {
            label: t("balance.netBalance"),
            value: formatGold(balance.netBalance),
            sub: "from hunts",
            accent: true,
          },
          {
            label: t("balance.dropsValue"),
            value: fmt(profitDropsGold),
            sub: `${balance.dropCount} items`,
            accent: true,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="px-5 py-4 border-b border-r border-border last:border-r-0 lg:border-b-0"
          >
            <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-4 mb-2">
              {s.label}
            </div>
            <div
              className={`text-[22px] font-medium tracking-[-0.025em] ${s.accent ? "text-sage" : "text-ink"}`}
            >
              {s.value}
            </div>
            {s.sub && (
              <div className="font-mono text-[10px] text-ink-4 mt-1">
                {s.sub}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ── Total profit callout ── */}
      <div className="bg-sage-light border border-sage-mid rounded-md px-5 py-4 flex items-center justify-between">
        <div>
          <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-sage mb-1.5">
            Total Party Profit
          </div>
          <div className="font-sans text-[30px] font-medium tracking-[-0.03em] text-sage-dark leading-none">
            +{profitTotal.toLocaleString(locale)}
          </div>
        </div>
        <div className="flex gap-6 text-right">
          {[
            ["Hunts", profitSessions],
            ["Drops", profitDropsGold],
          ].map(([k, v]) => (
            <div key={String(k)}>
              <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-sage mb-1">
                {k}
              </div>
              <div className="font-mono text-[14px] font-medium text-sage-dark">
                +{fmt(Number(v))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Profit per Member ── */}
      {memberCount > 0 && (
        <div>
          <div className="text-[13px] font-medium text-ink mb-3">
            Profit per Member
          </div>
          <div className="bg-paper-2 border border-border rounded-md overflow-hidden">
            {profitPerPlayer.map((p, _i) => (
              <div
                key={p.name}
                className="grid items-center gap-4 px-5 py-3.5 border-b border-border last:border-0"
                style={{ gridTemplateColumns: "200px 1fr 160px" }}
              >
                {/* Name + initial */}
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-sage-light border border-sage-mid flex items-center justify-center font-mono text-[10px] font-medium text-sage flex-shrink-0">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="text-[13px] font-medium text-ink truncate">
                    {p.name}
                  </div>
                </div>
                {/* Progress bar */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1 rounded-sm bg-paper-3 overflow-hidden">
                    <div
                      className="h-full bg-sage rounded-sm"
                      style={{ width: `${p.pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-ink-3 w-8 text-right">
                    {p.pct}%
                  </span>
                </div>
                {/* Amount */}
                <div className="text-right">
                  <div className="font-mono text-[13px] font-medium text-sage">
                    +{p.profit.toLocaleString(locale)}
                  </div>
                  {p.tc > 0 && (
                    <div className="font-mono text-[10px] text-ink-3">
                      +{p.tc.toLocaleString(locale)} TC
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
          <div className="text-[13px] font-medium text-ink mb-3">
            Settlement Transfers
          </div>
          <div className="bg-paper-2 border border-border rounded-md overflow-hidden">
            <div
              className="grid px-5 py-2 bg-paper-3 border-b border-border font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4"
              style={{ gridTemplateColumns: "1fr 32px 1fr 1fr" }}
            >
              <div>From</div>
              <div />
              <div>To</div>
              <div className="text-right">Amount</div>
            </div>
            {totalTransfersData.transfers.map((t: any, i: number) => (
              <div
                key={`${t.from}-${t.to}-${i}`}
                className="grid items-center px-5 py-3 border-b border-border last:border-0 hover:bg-paper-3 transition-colors group"
                style={{ gridTemplateColumns: "1fr 32px 1fr 1fr" }}
              >
                <div className="text-[13px] font-medium text-ink">{t.from}</div>
                <div className="flex items-center justify-center">
                  <svg
                    width="12"
                    height="12"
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
                <div className="text-[13px] text-ink-2">{t.to}</div>
                <div className="flex items-center justify-end gap-2">
                  <span className="font-mono text-[13px] font-medium text-ink">
                    {t.amount.toLocaleString(locale)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(
                        `${t.from} pays ${t.amount.toLocaleString(locale)} to ${t.to}`,
                      )
                    }
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-ink-4 hover:text-ink-2 cursor-pointer"
                  >
                    <CopyIcon size={12} />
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
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center gap-2 mb-3 cursor-pointer"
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
            <span className="font-mono text-[10px] text-ink-4 bg-paper-3 border border-border rounded-full px-2 py-0.5">
              {sessionsWithTransfers.length} sessions
            </span>
          </button>

          {showHistory && (
            <div className="bg-paper-2 border border-border rounded-md overflow-hidden">
              <div
                className="grid px-5 py-2 bg-paper-3 border-b border-border font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4 items-center"
                style={{ gridTemplateColumns: "1fr 1fr 1fr 32px 1fr 100px" }}
              >
                <div>Session</div>
                <div>Date</div>
                <div>From</div>
                <div />
                <div>To</div>
                <div className="text-right">Amount</div>
              </div>
              {sessionsWithTransfers
                .sort(
                  (a, b) =>
                    new Date(b.huntDate).getTime() -
                    new Date(a.huntDate).getTime(),
                )
                .map((sh, si) => {
                  const parsed = parseSessionData(sh.rawSessionData || "");
                  if (typeof parsed === "string") return null;

                  const mappedPlayers = parsed.players.reduce((acc, player) => {
                    const mappings = sh.playerMappings as
                      | Record<string, string>
                      | undefined;
                    const mappedName = mappings?.[player.name] || player.name;
                    const existing = acc.find((p) => p.name === mappedName);
                    if (existing) {
                      existing.loot += player.loot;
                      existing.supplies += player.supplies;
                      existing.balance += player.balance;
                      existing.damage += player.damage;
                      existing.healing += player.healing;
                    } else {
                      acc.push({ ...player, name: mappedName });
                    }
                    return acc;
                  }, [] as PlayerData[]);

                  return (
                    <SessionHistoryRow
                      key={sh.id || si}
                      session={{
                        huntName: sh.huntName,
                        huntDate: sh.huntDate,
                        players: mappedPlayers,
                      }}
                    />
                  );
                })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
