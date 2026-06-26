"use client";

import { BalanceTab } from "@/components/party/balance-tab";
import { DropsTab } from "@/components/party/drops-tab";
import { HuntSessionsTab } from "@/components/party/hunt-sessions-tab";
import { InviteDialog } from "@/components/party/invite-dialog";
import { PartyOverviewTab } from "@/components/party/party-overview-tab";
import { PartyVisibilityToggle } from "@/components/party/party-visibility-toggle";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/routing";
import { usePartyDetails } from "@/queries/party.queries";
import {
  ChevronLeftIcon,
  ExternalLink,
  GemIcon,
  LayoutDashboardIcon,
  SwordsIcon,
  WalletIcon,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

type Tab = "overview" | "sessions" | "drops" | "balance";

export const PartyDashboardView = () => {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const params = useParams();
  const partyId = params.id as string;
  const session = useSession();
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState<string | undefined>(undefined);

  const { data: party, isLoading } = usePartyDetails(partyId);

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
        <div className="flex gap-1 bg-card/40 p-1 rounded-xl border border-border/50 backdrop-blur-sm w-fit">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-9 w-24 rounded-lg" />
          ))}
        </div>

        {/* Overview Tab Content Skeleton */}
        <div className="space-y-8">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="rounded-[1.5rem] border border-border/50 bg-card/40 backdrop-blur-sm p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-4 rounded-full" />
                  <Skeleton className="h-4 w-24 rounded" />
                </div>
                <Skeleton className="h-8 w-16 rounded" />
              </div>
            ))}
          </div>

          {/* Members List */}
          <div className="rounded-[1.5rem] border border-border/50 bg-card/40 backdrop-blur-sm p-6 space-y-6">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-32 rounded" />
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-background/30 border border-border/30"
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
      key: "overview",
      label: t("tabs.overview"),
      icon: <LayoutDashboardIcon size={16} />,
    },
    {
      key: "sessions",
      label: t("tabs.sessions"),
      icon: <SwordsIcon size={16} />,
    },
    { key: "drops", label: t("tabs.drops"), icon: <GemIcon size={16} /> },
    {
      key: "balance",
      label: t("tabs.balance"),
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
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-foreground text-balance">
              {party.name}
            </h2>
            {party.description && (
              <p className="text-muted-foreground mt-1">{party.description}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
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
        <div className="flex gap-1 bg-card/40 p-1 rounded-xl border border-border/50 backdrop-blur-sm">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                activeTab === tab.key
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              }`}
            >
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Period filter (not for overview) */}
        {activeTab !== "overview" && (
          <div className="flex gap-2 items-center">
            {/* Period filter buttons */}
            <div className="flex gap-1 bg-card/40 p-1 rounded-xl border border-border/50 backdrop-blur-sm">
              {periodOptions.map((opt) => (
                <button
                  key={opt.key || "all"}
                  onClick={() => setPeriod(opt.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                    period === opt.key
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            
            {/* Month selector dropdown */}
            <div className="bg-card/40 p-1 rounded-xl border border-border/50 backdrop-blur-sm flex items-center">
              <select
                value={period && period.includes("-") ? period : ""}
                onChange={(e) => setPeriod(e.target.value || undefined)}
                className="bg-transparent border-0 text-xs font-medium text-muted-foreground focus:ring-0 focus:outline-none cursor-pointer py-1.5 px-2 hover:text-foreground transition-all duration-200"
              >
                <option value="" className="bg-card text-foreground">Select Month</option>
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value} className="bg-card text-foreground">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Tab Content */}
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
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
