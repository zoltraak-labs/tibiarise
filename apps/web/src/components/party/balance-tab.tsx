"use client";

import { usePartyBalance, usePartyHuntSessions } from "@/queries/party.queries";
import { calculateTransfers } from "@/services/loot-split/calculate-transfer";
import { parseSessionData, PlayerData } from "@/services/loot-split/parse-players-data";
import {
  ArrowRightIcon,
  ChevronRightIcon,
  CopyIcon,
  GemIcon,
  PackageIcon,
  SwordsIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

interface BalanceTabProps {
  partyId: string;
  period?: string;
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

  const isLoading = isBalanceLoading || isSessionsLoading;

  const formatGold = (value: string | undefined) => {
    if (!value) return "0";
    const num = parseInt(value);
    if (isNaN(num)) return "0";
    return num.toLocaleString(locale);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!balance) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border border-dashed border-border/50 rounded-[2rem] bg-card/30 backdrop-blur-sm">
        <WalletIcon className="h-10 w-10 text-muted-foreground/40 mb-4" />
        <p className="text-muted-foreground">{t("balance.noData")}</p>
      </div>
    );
  }

  // Calculate Aggregated Transfers
  const aggregatePlayerData: Record<string, any> = {};
  const sessionsWithTransfers = sessions
    ?.map((session) => {
      if (!session.rawSessionData) return null;
      const parsed = parseSessionData(session.rawSessionData);
      if (typeof parsed === "string") return null;

      // Apply per-session player mapping
      parsed.players = parsed.players.reduce((acc, player) => {
        const mappings = session.playerMappings as Record<string, string> | undefined;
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

      // Update aggregate data for the total settlement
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

      // Calculate transfers for THIS session
      const transfers = calculateTransfers(parsed.players);

      return {
        ...session,
        transfersData: transfers,
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);

  const playersToProcess = Object.values(aggregatePlayerData);
  const totalTransfersData =
    playersToProcess.length > 0 ? calculateTransfers(playersToProcess) : null;

  const memberCount = playersToProcess.length;
  const profitSessions = parseInt(balance.netBalance || "0");
  const profitDropsGold = parseInt(balance.totalDropsValue || "0");
  const profitDropsTc = parseInt(balance.totalDropsValueTc || "0");
  const profitTotal = profitSessions + profitDropsGold;
  const equalProfitGold = memberCount > 0 ? Math.floor(profitTotal / memberCount) : 0;
  const equalProfitTc = memberCount > 0 ? Math.floor(profitDropsTc / memberCount) : 0;
  const profitPerPlayer = playersToProcess
    .map((p) => ({ name: p.name, profit: equalProfitGold, tc: equalProfitTc }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.info(t("balance.copied"));
  };

  const netBalance = parseInt(balance.netBalance || "0");

  const cards = [
    {
      icon: <TrendingUpIcon size={20} className="text-success" />,
      label: t("balance.totalLoot"),
      value: formatGold(balance.totalLoot),
      color: "text-success",
    },
    {
      icon: <TrendingDownIcon size={20} className="text-destructive" />,
      label: t("balance.totalSupplies"),
      value: formatGold(balance.totalSupplies),
      color: "text-destructive",
    },
    {
      icon: <WalletIcon size={20} className="text-primary" />,
      label: t("balance.netBalance"),
      value: formatGold(balance.netBalance),
      color: netBalance >= 0 ? "text-success" : "text-destructive",
    },
    {
      icon: <GemIcon size={20} className="text-primary" />,
      label: t("balance.dropsValue"),
      value: formatGold(balance.totalDropsValue),
      color: "text-success",
    },
    {
      icon: <GemIcon size={20} className="text-primary" />,
      label: t("balance.dropsValueTc"), // TODO: Add translation key
      value: `${formatGold(balance.totalDropsValueTc)} TC`,
      color: "text-success",
    },
    {
      icon: <SwordsIcon size={20} className="text-primary" />,
      label: t("balance.totalSessions"),
      value: String(balance.sessionCount),
      color: "text-foreground",
    },
    {
      icon: <PackageIcon size={20} className="text-primary" />,
      label: t("balance.totalDrops"),
      value: String(balance.dropCount),
      color: "text-foreground",
    },
  ];

  const renderTransferGrid = (transfers: any[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {transfers.map((transfer, idx) => (
        <div
          key={`${transfer.from}-${transfer.to}-${idx}`}
          className="group relative rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm p-4 overflow-hidden transition-all duration-300 hover:border-primary/30 hover:bg-card/60"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {t("balance.transferFrom")}
              </span>
              <button
                onClick={() =>
                  copyToClipboard(
                    `${transfer.from} pays ${formatGold(transfer.amount.toString())} to ${transfer.to}`,
                  )
                }
                className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg hover:bg-primary/10 text-primary"
              >
                <CopyIcon size={14} />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex-1 space-y-1">
                <p className="text-sm font-bold truncate">{transfer.from}</p>
                <p className="text-lg font-black text-primary font-heading">
                  {formatGold(transfer.amount.toString())}
                </p>
              </div>

              <div className="flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
                  <ArrowRightIcon size={14} />
                </div>
              </div>

              <div className="flex-1 space-y-1 text-right">
                <p className="text-sm font-bold truncate">{transfer.to}</p>
                <span className="text-xs text-muted-foreground">
                  {t("balance.transferTo")}
                </span>
              </div>
            </div>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-primary/5 rounded-bl-[4rem] -mr-8 -mt-8 transition-transform duration-500 group-hover:scale-125" />
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card, idx) => (
          <div
            key={card.label}
            style={{ animationDelay: `${idx * 50}ms` }}
            className="rounded-[1.5rem] border border-border/50 bg-card/40 backdrop-blur-sm p-6 space-y-3 transition-all duration-300 hover:border-primary/30 hover:bg-card/50 animate-in zoom-in-95"
          >
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-background/50 border border-border/50">
                {card.icon}
              </div>
              <span className="text-sm text-muted-foreground font-medium truncate">
                {card.label}
              </span>
            </div>
            <p className={`text-2xl font-bold font-heading ${card.color}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Profit Breakdown */}
      {memberCount > 0 && (
        <div className="space-y-4 animate-in fade-in duration-700 delay-100">
          <h3 className="text-xl font-bold flex items-center gap-2 px-1">
            <ChevronRightIcon size={24} className="text-primary" />
            Profit per Character
          </h3>
          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm p-4 space-y-1">
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Profit (Sessions)</span>
              <p className={`text-xl font-bold font-heading ${profitSessions >= 0 ? "text-success" : "text-destructive"}`}>
                {profitSessions >= 0 ? "+" : ""}{profitSessions.toLocaleString(locale)}
              </p>
            </div>
            <div className="rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm p-4 space-y-1">
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Profit (Drops)</span>
              <p className="text-xl font-bold font-heading text-success">
                +{profitDropsGold.toLocaleString(locale)}
              </p>
              {profitDropsTc > 0 && (
                <p className="text-sm font-semibold text-blue-400">+{profitDropsTc.toLocaleString(locale)} TC</p>
              )}
            </div>
            <div className="rounded-2xl border border-primary/20 bg-primary/5 backdrop-blur-sm p-4 space-y-1">
              <span className="text-xs text-primary uppercase tracking-wider font-medium">Total Profit</span>
              <p className={`text-xl font-bold font-heading ${profitTotal >= 0 ? "text-success" : "text-destructive"}`}>
                {profitTotal >= 0 ? "+" : ""}{profitTotal.toLocaleString(locale)}
              </p>
              {profitDropsTc > 0 && (
                <p className="text-sm font-semibold text-blue-400">+{profitDropsTc.toLocaleString(locale)} TC</p>
              )}
            </div>
          </div>
          {/* Per member cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {profitPerPlayer.map((p) => (
              <div
                key={p.name}
                className="rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm p-4 flex items-center justify-between gap-4"
              >
                <span className="font-medium truncate">{p.name}</span>
                <div className="flex flex-col items-end shrink-0">
                  <span className={`font-bold font-heading text-lg ${p.profit >= 0 ? "text-success" : "text-destructive"}`}>
                    {p.profit >= 0 ? "+" : ""}{p.profit.toLocaleString(locale)}
                  </span>
                  {p.tc > 0 && (
                    <span className="text-xs font-semibold text-blue-400">+{p.tc.toLocaleString(locale)} TC</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sessions History (New Section) */}
      <div className="space-y-6 animate-in fade-in duration-700 delay-200">
        <h3 className="text-xl font-bold flex items-center gap-2 px-1">
          <ChevronRightIcon size={24} className="text-primary" />
          {t("balance.historyTitle")}
        </h3>

        {sessionsWithTransfers && sessionsWithTransfers.length > 0 ? (
          <div className="space-y-10">
            {sessionsWithTransfers
              .sort(
                (a, b) =>
                  new Date(b.huntDate).getTime() -
                  new Date(a.huntDate).getTime(),
              )
              .map((session) => (
                <div key={session.id} className="space-y-4">
                  <div className="flex items-center justify-between bg-muted/30 px-4 py-2 rounded-xl border border-border/40">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-primary" />
                      <span className="font-bold text-sm">
                        {session.huntName}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(session.huntDate).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-success">
                      {t("balance.profitEach")}:{" "}
                      {formatGold(session.transfersData.profitEach.toString())}
                    </div>
                  </div>
                  {session.transfersData.transfers.length > 0 ? (
                    renderTransferGrid(session.transfersData.transfers)
                  ) : (
                    <p className="text-xs text-muted-foreground px-4 italic">
                      {t("balance.noTransfersNeeded")}
                    </p>
                  )}
                </div>
              ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-12 border border-dashed border-border/50 rounded-[2rem] bg-card/20">
            <p className="text-sm text-muted-foreground">
              {t("balance.noHistory")}
            </p>
          </div>
        )}
      </div>

      {/* Aggregated Settlement (Total) */}
      {totalTransfersData && totalTransfersData.transfers.length > 0 && (
        <div className="space-y-4 pt-8 border-t border-border/50 animate-in fade-in duration-700 delay-500">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <ChevronRightIcon size={20} className="text-primary" />
              {t("balance.settlementTitle")} (Total)
            </h3>
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full border border-border/50">
              <span className="font-medium text-success">
                {t("balance.profitEach")}:{" "}
                {formatGold(totalTransfersData.profitEach.toString())}
              </span>
            </div>
          </div>

          {renderTransferGrid(totalTransfersData.transfers)}
        </div>
      )}
    </div>
  );
}
