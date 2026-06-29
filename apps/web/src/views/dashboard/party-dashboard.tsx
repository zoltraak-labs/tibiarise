"use client";

import { BalanceTab } from "@/components/party/balance-tab";
import { DropsTab } from "@/components/party/drops-tab";
import { HuntSessionsTab } from "@/components/party/hunt-sessions-tab";
import { InviteDialog } from "@/components/party/invite-dialog";
import { PartyOverviewTab } from "@/components/party/party-overview-tab";
import { PartyVisibilityToggle } from "@/components/party/party-visibility-toggle";
import { Button } from "@tibiarise/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tibiarise/ui";
import { Link } from "@/i18n/routing";
import { usePartyBalance, usePartyDetails, usePartyHuntSessions } from "@/queries/party.queries";
import {
  ChevronLeftIcon,
  ExternalLink,
  GemIcon,
  LayoutDashboardIcon,
  SwordsIcon,
  WalletIcon,
  TrendingUpIcon,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Skeleton } from "@tibiarise/ui";

type Tab = "dashboard" | "overview" | "sessions" | "drops" | "balance";

// ── Dashboard overview tab ────────────────────────────────────────────────────

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}kk`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return n.toLocaleString();
}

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
  const netBalance = balance ? parseInt(balance.netBalance) : 0;
  const totalLoot = balance ? parseInt(balance.totalLoot) : 0;
  const totalSupplies = balance ? parseInt(balance.totalSupplies) : 0;
  const sessionCount = balance?.sessionCount ?? 0;
  const avgProfit = sessionCount > 0 ? Math.round(netBalance / sessionCount) : 0;
  const dropCount = balance?.dropCount ?? 0;

  const topSessions = [...sessions]
    .sort((a, b) => parseInt(b.balance) - parseInt(a.balance))
    .slice(0, 5);

  const heroStats = [
    { label: "Total Profit", value: fmt(netBalance), sub: `${sessionCount} sessions`, accent: true },
    { label: "Total Loot", value: fmt(totalLoot), sub: `${fmt(totalSupplies)} in supplies`, accent: false },
    { label: "Avg Profit", value: fmt(avgProfit), sub: "per session", accent: false },
    { label: "Drops Logged", value: String(dropCount), sub: "items recorded", accent: false },
  ];

  return (
    <div className="space-y-6">
      {/* Hero stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {heroStats.map((s) => (
          <div
            key={s.label}
            className={`rounded-lg border p-5 space-y-2 ${
              s.accent
                ? "border-primary/30 bg-primary/5"
                : "border-border bg-card"
            }`}
          >
            <div className={`text-xs font-bold uppercase tracking-wider ${s.accent ? "text-primary" : "text-muted-foreground"}`}>
              {s.label}
            </div>
            <div className={`text-3xl font-black tracking-tight ${s.accent ? "text-primary" : "text-foreground"}`}>
              {s.value}
            </div>
            <div className={`text-xs ${s.accent ? "text-primary/70" : "text-muted-foreground"}`}>
              {s.sub}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
        {/* Members card */}
        <div className="rounded-lg border border-border bg-card p-6">
          <h3 className="text-sm font-bold text-foreground mb-4">Party Members</h3>
          <div className="space-y-3">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-3 p-3 rounded-lg bg-background border border-border">
                <div className="w-9 h-9 rounded-full bg-primary/15 border border-primary/20 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                  {m.character.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-foreground truncate">{m.character.name}</div>
                  <div className="text-xs text-muted-foreground font-mono">
                    {m.character.vocation ?? "Unknown"} · Lv {m.character.level} · {m.character.world}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top sessions */}
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex justify-between items-center">
            <h3 className="text-sm font-bold text-foreground">Top Sessions</h3>
            <Button
              type="button"
              onClick={() => onNavigate("sessions")}
              className="text-xs font-mono text-primary hover:underline"
            >
              View all →
            </Button>
          </div>
          {topSessions.length === 0 ? (
            <div className="px-5 py-8 text-center text-muted-foreground text-sm">No sessions yet</div>
          ) : (
            topSessions.map((s, i) => (
              <div
                key={s.id}
                className="flex items-center gap-3 px-5 py-3 border-b border-border/20 last:border-0"
              >
                <div className="font-mono text-xs text-muted-foreground/50 w-4">{i + 1}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-foreground truncate">{s.huntName}</div>
                  <div className="font-mono text-[10px] text-muted-foreground">
                    {new Date(s.huntDate).toLocaleDateString()}
                    {s.duration ? ` · ${Math.floor(s.duration / 60)}h ${s.duration % 60}m` : ""}
                  </div>
                </div>
                <div className="font-mono text-sm font-medium text-primary">{fmt(parseInt(s.balance))}</div>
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
        label: currentDate.toLocaleString("default", { month: "long", year: "numeric" }),
      });
      currentDate.setMonth(currentDate.getMonth() + 1);
    }
    return months.reverse(); // Newest first
  };

  const monthOptions = party ? getMonthsList(party.createdAt) : [];

  if (isLoading) {
    return (
      <div className="container mx-auto py-12 px-4 min-h-dvh space-y-8">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="inline-flex items-center">
            <Skeleton className="h-4 w-32 rounded" />
          </div>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="space-y-2">
              <Skeleton className="h-9 w-64 rounded-md" />
              <Skeleton className="h-4 w-96 rounded-md" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-32 rounded-lg" />
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
          </div>
        </div>

        {/* Tab Navigation Section */}
        <div className="flex gap-1 bg-card p-1 rounded-lg border border-border w-fit">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-9 w-24 rounded-lg" />
          ))}
        </div>

        {/* Overview Tab Content Skeleton */}
        <div className="space-y-8">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
             {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="rounded-lg border border-border bg-card p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-4 rounded-full" />
                  <Skeleton className="h-4 w-24 rounded" />
                </div>
                <Skeleton className="h-8 w-16 rounded" />
              </div>
            ))}
          </div>

          {/* Members List */}
           <div className="rounded-lg border border-border bg-card p-6 space-y-6">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-32 rounded" />
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                 <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-lg bg-background border border-border"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton className="w-10 h-10 rounded-full" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-40 rounded" />
                      <Skeleton className="h-3 w-56 rounded" />
                    </div>
                  </div>
                  <Skeleton className="h-3 w-16 rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!party) {
    return (
      <div className="container mx-auto py-12 px-4 min-h-dvh flex flex-col items-center justify-center gap-4">
        <h2 className="text-2xl font-bold">{t("partyNotFound")}</h2>
        <Link href="/dashboard/party">
          <Button variant="outline" className="rounded-xl">
            <ChevronLeftIcon size={16} className="mr-2" />
            {t("buttons.backToParties")}
          </Button>
        </Link>
      </div>
    );
  }

  const isOwner =
    party.createdBy === session.data?.user?.id ||
    party.members.some(
      (m) => m.userId === session.data?.user?.id && m.isLeader,
    );

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    {
      key: "dashboard",
      label: "Dashboard",
      icon: <TrendingUpIcon size={16} />,
    },
    {
      key: "overview",
      label: t("tabs.overview"),
      icon: <LayoutDashboardIcon size={16} />,
    },
    {
      key: "sessions",
      label: t("tabs.sessions"),
      icon: <SwordsIcon size={16} />,
    },
    { key: "drops", label: "Drops & Rares", icon: <GemIcon size={16} /> },
    {
      key: "balance",
      label: "Profit & Splits",
      icon: <WalletIcon size={16} />,
    },
  ];

  const periodOptions = [
    { key: undefined, label: t("periods.all") },
    { key: "week", label: t("periods.week") },
    { key: "month", label: t("periods.month") },
    { key: "year", label: t("periods.year") },
  ];

  return (
    <div className="container mx-auto py-12 px-4 min-h-dvh">
      {/* Header */}
      <div className="mb-8">
        <Link
          href="/dashboard/party"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-primary transition-colors mb-4 group"
        >
          <ChevronLeftIcon
            size={14}
            className="mr-1 transition-transform group-hover:-translate-x-0.5"
          />
          {t("buttons.backToParties")}
        </Link>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-3xl md:text-4xl font-sans font-medium text-foreground text-balance">
              {party.name}
            </h2>
            {party.description && (
              <p className="text-muted-foreground mt-1">{party.description}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Link href="/tools/loot-split">
              <Button
                variant="outline"
                size="sm"
                className="text-[12px] h-9 px-3.5 gap-1.5 border-border/60 text-muted-foreground hover:text-foreground"
              >
                <svg width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <rect x="3" y="3" width="18" height="18" rx="2"/>
                  <path d="M3 9h18M9 21V9"/>
                </svg>
                Loot Split
              </Button>
            </Link>
            {party.slug && (
              <Link href={`/party/${party.slug}`} target="_blank">
                <Button variant="ghost" size="sm" className="rounded-lg">
                  <ExternalLink size={14} className="mr-2" />
                  {t("buttons.viewPublicPage")}
                </Button>
              </Link>
            )}
            {true && (
              <>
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
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div className="flex gap-1 bg-card p-1 rounded-lg border border-border">
          {tabs.map((tab) => (
            <Button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                activeTab === tab.key
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              }`}
            >
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
            </Button>
          ))}
        </div>

        {/* Period filter (not for overview) */}
        {activeTab !== "overview" && activeTab !== "dashboard" && (
          <div className="flex gap-2 items-center">
            {/* Period filter buttons */}
             <div className="flex gap-1 bg-card p-1 rounded-lg border border-border">
              {periodOptions.map((opt) => (
                <Button
                  key={opt.key || "all"}
                  type="button"
                  onClick={() => setPeriod(opt.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                    period === opt.key
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                  }`}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
            
            {/* Month selector dropdown */}
             <div className="bg-card p-1 rounded-lg border border-border flex items-center">
              <Select
                value={period && period.includes("-") ? period : "__none__"}
                onValueChange={(value) =>
                  setPeriod(value === "__none__" ? undefined : value)
                }
              >
                <SelectTrigger className="bg-transparent border-0 text-xs font-medium text-muted-foreground py-1.5 px-2 hover:text-foreground transition-all duration-200 h-auto">
                  <SelectValue placeholder="Select Month" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Select Month</SelectItem>
                  {monthOptions.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      {/* Tab Content */}
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
        {activeTab === "dashboard" && (
          <PartyDashboardTab
            balance={balance}
            sessions={sessions ?? []}
            members={party.members}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === "overview" && (
          <PartyOverviewTab party={party} isOwner={isOwner} />
        )}
        {activeTab === "sessions" && (
          <HuntSessionsTab partyId={partyId} period={period} members={party.members} />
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
