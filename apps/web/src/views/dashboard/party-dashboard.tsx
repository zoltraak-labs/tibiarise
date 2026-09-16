"use client";

import {
  CaretDownIcon as ChevronDownIcon,
  CaretLeftIcon as ChevronLeftIcon,
  ArrowSquareOutIcon as ExternalLink,
} from "@phosphor-icons/react";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@tibiarise/ui";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BalanceTab } from "@/components/party/balance-tab";
import { DropsTab } from "@/components/party/drops-tab";
import { HuntSessionsTab } from "@/components/party/hunt-sessions-tab";
import { InviteDialog } from "@/components/party/invite-dialog";
import { PartyOverviewTab } from "@/components/party/party-overview-tab";
import { PartyPublicViewSelect } from "@/components/party/party-public-view-select";
import { PartyVisibilityToggle } from "@/components/party/party-visibility-toggle";
import { Link } from "@/i18n/routing";
import { isPartyOwner } from "@/lib/party-ownership";
import { cn } from "@/lib/utils";
import {
  usePartyBalance,
  usePartyDetails,
  usePartyHuntSessions,
} from "@/queries/party.queries";

type Tab = "dashboard" | "overview" | "sessions" | "drops" | "balance";

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(n: number) {
  if (n >= 1_000_000_000)
    return `${(n / 1_000_000_000).toFixed(2).replace(/\.?0+$/, "")}B`;
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}kk`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return n.toLocaleString();
}

function _fmtFull(n: number) {
  return n.toLocaleString("en-US");
}

// ── Dashboard overview tab ────────────────────────────────────────────────────

function PartyDashboardTab({
  balance,
  sessions,
  members,
  onNavigate,
}: {
  balance: import("@/queries/party.queries").PartyBalance | undefined;
  sessions: import("@/queries/party.queries").HuntSession[];
  members: import("@/queries/party.queries").PartyMember[];
  onNavigate: (tab: Tab) => void;
}) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const netBalance = balance ? parseInt(balance.netBalance, 10) : 0;
  const totalLoot = balance ? parseInt(balance.totalLoot, 10) : 0;
  const totalSupplies = balance ? parseInt(balance.totalSupplies, 10) : 0;
  const sessionCount = balance?.sessionCount ?? 0;

  const topSessions = [...sessions]
    .sort((a, b) => parseInt(b.balance, 10) - parseInt(a.balance, 10))
    .slice(0, 5);

  // Monthly balance chart
  const byMonth = sessions.reduce<Record<string, number>>((acc, s) => {
    const d = new Date(s.huntDate);
    const key = d.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
    acc[key] = (acc[key] ?? 0) + parseInt(s.balance, 10);
    return acc;
  }, {});

  const monthEntries = Object.entries(byMonth)
    .sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime())
    .slice(0, 6)
    .reverse();

  const maxBar = Math.max(...monthEntries.map(([, v]) => Math.abs(v)), 1);

  const heroStats = [
    {
      label: t("dashboardTab.stats.totalLoot"),
      value: fmt(totalLoot),
      accent: false,
    },
    {
      label: t("dashboardTab.stats.totalSupplies"),
      value: fmt(totalSupplies),
      accent: false,
    },
    {
      label: t("dashboardTab.stats.netBalance"),
      value: fmt(netBalance),
      accent: true,
    },
    {
      label: t("dashboardTab.stats.sessions"),
      value: String(sessionCount),
      accent: false,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {heroStats.map((s) => (
          <div
            key={s.label}
            className={cn(
              "rounded-md border p-5",
              s.accent
                ? "bg-sage-light border-sage-mid"
                : "bg-paper-2 border-border",
            )}
          >
            <div
              className={cn(
                "font-mono text-[9px] uppercase tracking-[0.1em] mb-2",
                s.accent ? "text-sage" : "text-ink-3",
              )}
            >
              {s.label}
            </div>
            <div
              className={cn(
                "font-sans text-[26px] font-medium tracking-[-0.03em] leading-none",
                s.accent ? "text-sage" : "text-ink",
              )}
            >
              {s.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3">
        {/* Monthly Balance chart */}
        <div className="bg-paper-2 border border-border rounded-md p-5">
          <div className="text-[13px] font-medium text-ink mb-1">
            {t("dashboardTab.monthlyBalance")}
          </div>
          <div className="font-mono text-[11px] text-ink-3 mb-5">
            {t("dashboardTab.netGoldPerMonth")}
          </div>
          {monthEntries.length === 0 ? (
            <div className="text-[13px] text-ink-3 text-center py-8">
              {t("dashboardTab.noSessionsYet")}
            </div>
          ) : (
            <div className="flex gap-6 items-end h-24">
              {monthEntries.map(([label, val]) => {
                const pct = Math.round((Math.abs(val) / maxBar) * 80);
                return (
                  <div
                    key={label}
                    className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <div className="font-mono text-[10px] text-sage font-medium">
                      {fmt(val)}
                    </div>
                    <div
                      className="w-full max-w-14 bg-sage rounded-t-[3px]"
                      style={{ height: `${pct}px` }}
                    />
                    <div className="font-mono text-[9px] text-ink-3">
                      {label.split(" ")[0]}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Sessions */}
        <div className="bg-paper-2 border border-border rounded-md overflow-hidden">
          <div className="px-4 py-3.5 border-b border-border flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink">
              {t("dashboardTab.topSessions")}
            </span>
            <button
              onClick={() => onNavigate("sessions")}
              className="font-mono text-[11px] text-sage hover:underline"
            >
              {t("dashboardTab.viewAll")} →
            </button>
          </div>
          {topSessions.length === 0 ? (
            <div className="px-4 py-8 text-center font-mono text-[12px] text-ink-3">
              {t("dashboardTab.noSessionsYet")}
            </div>
          ) : (
            topSessions.map((s, i) => (
              <div
                key={s.id}
                className="flex items-center gap-2.5 px-4 py-2.5 border-b border-border last:border-0"
              >
                <div className="font-mono text-[10px] text-ink-3 w-3.5">
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[12px] font-medium text-ink truncate">
                    {s.huntName}
                  </div>
                  <div className="font-mono text-[10px] text-ink-3 mt-0.5">
                    {new Date(s.huntDate).toLocaleDateString()}
                    {s.duration
                      ? ` · ${Math.floor(s.duration / 60)}h ${s.duration % 60}m`
                      : ""}
                  </div>
                </div>
                <div className="font-mono text-[12px] font-medium text-sage">
                  {fmt(parseInt(s.balance, 10))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export const PartyDashboardView = () => {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const params = useParams();
  const partyId = params.id as string;
  const session = useSession();
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [period, setPeriod] = useState<string | undefined>(undefined);

  const { data: party, isLoading } = usePartyDetails(partyId);
  const { data: balance } = usePartyBalance(partyId);
  const { data: sessions } = usePartyHuntSessions(partyId);

  const getMonthsList = (startDateStr: string | Date) => {
    const start = new Date(startDateStr);
    const end = new Date();
    const months = [];
    const currentDate = new Date(start.getFullYear(), start.getMonth(), 1);

    while (currentDate <= end) {
      months.push({
        value: `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`,
        label: currentDate.toLocaleString("default", {
          month: "long",
          year: "numeric",
        }),
      });
      currentDate.setMonth(currentDate.getMonth() + 1);
    }
    return months.reverse();
  };

  const monthOptions = party ? getMonthsList(party.createdAt) : [];

  if (isLoading) {
    return (
      <div className="py-10 px-7 min-h-dvh space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-28 rounded" />
          <Skeleton className="h-9 w-56 rounded-md" />
        </div>
        <div className="flex gap-1.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} className="h-8 w-24 rounded-full" />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-24 rounded-md" />
          ))}
        </div>
      </div>
    );
  }

  if (!party) {
    return (
      <div className="py-12 px-7 min-h-dvh flex flex-col items-center justify-center gap-4">
        <h2 className="text-[22px] font-medium text-ink">
          {t("partyNotFound")}
        </h2>
        <Link href="/dashboard/party">
          <Button variant="outline" size="sm">
            <ChevronLeftIcon size={14} className="mr-1" />
            {t("buttons.backToParties")}
          </Button>
        </Link>
      </div>
    );
  }

  // session.user.id is the OAuth provider id; ownership resolves by email,
  // the only identity shared between the session and the local DB.
  const isOwner = isPartyOwner(party, session.data?.user?.email);

  const TABS: { key: Tab; label: string }[] = [
    { key: "dashboard", label: t("dashboardTab.tabs.dashboard") },
    { key: "overview", label: t("tabs.overview") },
    { key: "sessions", label: t("tabs.sessions") },
    { key: "drops", label: t("dashboardTab.tabs.dropsRares") },
    { key: "balance", label: t("dashboardTab.tabs.profitSplits") },
  ];

  const periodOptions = [
    { key: undefined, label: t("periods.all") },
    { key: "week", label: t("periods.week") },
    { key: "month", label: t("periods.month") },
    { key: "year", label: t("periods.year") },
  ];

  const showFilter = activeTab !== "overview" && activeTab !== "dashboard";

  return (
    <div className="py-10 px-7 min-h-dvh flex flex-col gap-0">
      {/* Header */}
      <div className="mb-5">
        <Link
          href="/dashboard/party"
          className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-3 hover:text-ink mb-2.5 transition-colors"
        >
          <ChevronLeftIcon size={12} />
          {t("buttons.backToParties")}
        </Link>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <h1 className="text-[32px] font-medium tracking-[-0.03em] text-ink leading-none">
            {party.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/tools/loot-split">
              <button className="inline-flex items-center gap-1.5 font-sans text-[12px] text-ink-2 bg-transparent border border-border-strong rounded-sm px-3 py-[7px] hover:text-ink transition-colors cursor-pointer">
                <svg
                  width="11"
                  height="11"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M9 21V9" />
                </svg>
                {t("dashboardTab.lootSplit")}
              </button>
            </Link>
            {party.isPublic && party.slug && (
              <Link href={`/party/${party.slug}`} target="_blank">
                <button className="inline-flex items-center gap-1.5 font-sans text-[12px] text-ink-2 bg-transparent border border-border-strong rounded-sm px-3 py-[7px] hover:text-ink transition-colors cursor-pointer">
                  <ExternalLink size={11} />
                  {t("buttons.viewPublicPage")}
                </button>
              </Link>
            )}
            {party.isPublic && party.slug && (
              <span className="font-mono text-[11px] text-ink-3 px-1">
                /party/{party.slug}
              </span>
            )}
            {isOwner && (
              <>
                <PartyPublicViewSelect
                  partyId={party.id}
                  publicView={party.publicView}
                />
                <PartyVisibilityToggle
                  partyId={party.id}
                  isPublic={party.isPublic}
                  slug={party.slug}
                />
                <InviteDialog partyId={party.id} partyName={party.name} />
              </>
            )}
          </div>
        </div>
        {party.description && (
          <p className="font-mono text-[12px] text-ink-3 mt-2">
            {party.description}
          </p>
        )}
      </div>

      {/* Tabs + Filter row */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-border mb-5">
        <div
          role="tablist"
          className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none snap-x min-w-0"
        >
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "rounded-full border px-4 py-2 text-[13px] font-medium transition-all whitespace-nowrap cursor-pointer snap-start",
                activeTab === tab.key
                  ? "border-ink bg-ink text-paper"
                  : "border-border-strong bg-transparent text-ink-2 hover:text-ink",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {showFilter && (
          <div className="flex flex-wrap gap-1.5 items-center justify-end">
            {periodOptions.map((opt) => (
              <button
                key={opt.key ?? "all"}
                type="button"
                onClick={() => setPeriod(opt.key)}
                className={cn(
                  "font-mono text-[11px] rounded-full border px-[13px] py-[6px] transition-all whitespace-nowrap cursor-pointer",
                  period === opt.key
                    ? "border-ink bg-ink text-paper"
                    : "border-border-strong bg-transparent text-ink-2 hover:text-ink",
                )}
              >
                {opt.label}
              </button>
            ))}
            <Select
              value={period?.includes("-") ? period : "__none__"}
              onValueChange={(value) =>
                setPeriod(value === "__none__" ? undefined : value)
              }
            >
              <SelectTrigger className="font-mono text-[11px] rounded-full border border-border-strong bg-transparent text-ink-2 px-[13px] py-[6px] h-auto gap-1 hover:text-ink transition-colors">
                <SelectValue placeholder={t("dashboardTab.selectMonth")} />
                <ChevronDownIcon size={10} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  {t("dashboardTab.selectMonth")}
                </SelectItem>
                {monthOptions.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Tab Content */}
      <div aria-live="polite" aria-atomic="true">
        {activeTab === "dashboard" && (
          <PartyDashboardTab
            balance={balance}
            sessions={sessions ?? []}
            members={party.members}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === "overview" && (
          <PartyOverviewTab
            party={party}
            isOwner={isOwner}
            sessionCount={balance?.sessionCount}
          />
        )}
        {activeTab === "sessions" && (
          <HuntSessionsTab
            partyId={partyId}
            period={period}
            members={party.members}
          />
        )}
        {activeTab === "drops" && (
          <DropsTab partyId={partyId} period={period} members={party.members} />
        )}
        {activeTab === "balance" && (
          <BalanceTab partyId={partyId} period={period} />
        )}
      </div>
    </div>
  );
};
