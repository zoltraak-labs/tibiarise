"use client";

import {
  CaretDownIcon as ChevronDownIcon,
  CaretLeftIcon as ChevronLeftIcon,
} from "@phosphor-icons/react";
import { GROUP_STRENGTH_TIERS } from "@tibiarise/shared";
import {
  AchievementBadge,
  type AchievementTier,
  ActiveIndicator,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@tibiarise/ui";
import { useParams, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { BalanceTab } from "@/components/party/balance-tab";
import { DropsTab } from "@/components/party/drops-tab";
import { HuntSessionsTab } from "@/components/party/hunt-sessions-tab";
import {
  formatDuration,
  formatMonthShort,
  formatMonthYear,
  formatShortDate,
  splitUnit,
} from "@/components/party/party-format";
import { PartyMembersCard } from "@/components/party/party-members-card";
import { PartyOverviewTab } from "@/components/party/party-overview-tab";
import { PartyPublicViewSelect } from "@/components/party/party-public-view-select";
import { PartyVisibilityToggle } from "@/components/party/party-visibility-toggle";
import { FaiscaNote } from "@/components/pet/faisca-note";
import { CountUp } from "@/components/shared/count-up";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatGoldKk } from "@/lib/format";
import { isPartyOwner } from "@/lib/party-ownership";
import { cn } from "@/lib/utils";
import {
  type HuntSession,
  type Party,
  type PartyBalance,
  usePartyBalance,
  usePartyDetails,
  usePartyHuntSessions,
} from "@/queries/party.queries";

type Tab = "dashboard" | "sessions" | "drops" | "balance" | "members";

const CARD = "rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]";
const PILL_SOFT =
  "inline-flex h-11 items-center gap-2 rounded-full bg-paper-3 px-4 text-[14px] text-ink press hover:bg-paper-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** Sessions needed per Group Strength tier (same scale as the profile badge). */
const GROUP_TIERS: { tier: AchievementTier; sessions: number }[] = (
  Object.entries(GROUP_STRENGTH_TIERS) as [AchievementTier, number][]
).map(([tier, sessions]) => ({ tier, sessions }));

const GROUP_GLYPH = [
  "M12 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  "M5.5 12a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z",
  "M18.5 12a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z",
  "M6.5 20a5.5 5.5 0 0 1 11 0",
  "M1.8 18.5a3.8 3.8 0 0 1 4.6-3.6",
  "M22.2 18.5a3.8 3.8 0 0 0-4.6-3.6",
];

// ── Painel tab ────────────────────────────────────────────────────────────────

function GroupStrengthCard({ sessionCount }: { sessionCount: number }) {
  const t = useTranslations("Dashboard.PartyTrackerPage.panel");
  const reached = GROUP_TIERS.filter((g) => sessionCount >= g.sessions);
  const current = reached.at(-1);
  const next = GROUP_TIERS[reached.length];
  const tier: AchievementTier = current?.tier ?? "none";
  const progress = next
    ? Math.min(
        100,
        Math.round(
          ((sessionCount - (current?.sessions ?? 0)) /
            (next.sessions - (current?.sessions ?? 0))) *
            100,
        ),
      )
    : 100;

  return (
    <section
      data-reveal=""
      aria-labelledby="group-strength"
      className={cn(CARD, "flex items-center gap-4")}
    >
      <AchievementBadge
        glyph={GROUP_GLYPH}
        tier={tier}
        locked={!current}
        size={64}
        label={t("groupBadge")}
      />
      <div className="min-w-0 flex-1">
        <h2 id="group-strength" className="text-[15px] font-semibold text-ink">
          {t("groupStrength", { tier: t(`tiers.${tier}`) })}
        </h2>
        <div
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t("groupBadge")}
          className="mt-2.5 h-2 rounded-full bg-paper-3"
        >
          <div
            className="h-full rounded-full bg-brand"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-1.5 text-[12px] text-ink-3">
          {next
            ? t("groupProgress", {
                current: sessionCount,
                target: next.sessions,
                next: t(`tiers.${next.tier}`),
              })
            : t("groupMax", { current: sessionCount })}
        </div>
      </div>
    </section>
  );
}

function PartyDashboardTab({
  balance,
  sessions,
  party,
  isOwner,
  onNavigate,
}: {
  balance: PartyBalance | undefined;
  sessions: HuntSession[];
  party: Party;
  isOwner: boolean;
  onNavigate: (tab: Tab) => void;
}) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const p = useTranslations("Dashboard.PartyTrackerPage.panel");
  const locale = useLocale() as AppLocale;
  const netBalance = balance ? parseInt(balance.netBalance, 10) : 0;
  const totalLoot = balance ? parseInt(balance.totalLoot, 10) : 0;
  const totalSupplies = balance ? parseInt(balance.totalSupplies, 10) : 0;
  const sessionCount = balance?.sessionCount ?? 0;

  const ranked = [...sessions].sort(
    (a, b) => parseInt(b.balance, 10) - parseInt(a.balance, 10),
  );
  const topSessions = ranked.slice(0, 5);
  const topValue = Math.max(
    ...topSessions.map((s) => Math.abs(parseInt(s.balance, 10))),
    1,
  );

  const byMonth = sessions.reduce<Record<string, number>>((acc, s) => {
    const d = new Date(s.huntDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    acc[key] = (acc[key] ?? 0) + parseInt(s.balance, 10);
    return acc;
  }, {});
  const monthEntries = Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6);
  const maxBar = Math.max(...monthEntries.map(([, v]) => Math.abs(v)), 1);

  const goldValue = (v: number) => splitUnit(formatGoldKk(v, locale)).value;
  const kpis = [
    {
      label: t("dashboardTab.stats.totalLoot"),
      amount: totalLoot,
      format: goldValue,
      unit: splitUnit(formatGoldKk(totalLoot, locale)).unit,
      accent: false,
    },
    {
      label: p("kpiSupplies"),
      amount: totalSupplies,
      format: goldValue,
      unit: splitUnit(formatGoldKk(totalSupplies, locale)).unit,
      accent: false,
    },
    {
      label: t("dashboardTab.stats.netBalance"),
      amount: netBalance,
      format: goldValue,
      unit: splitUnit(formatGoldKk(netBalance, locale)).unit,
      accent: true,
    },
    {
      label: t("dashboardTab.stats.sessions"),
      amount: sessionCount,
      format: (v: number) => String(v),
      unit: p("unitHunts", { count: sessionCount }),
      accent: false,
    },
  ];

  return (
    <>
      <section
        aria-label={t("dashboardTab.tabs.dashboard")}
        className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4"
      >
        {kpis.map((k) => (
          <div
            key={k.label}
            data-reveal=""
            className="rounded-[24px] bg-paper-2 px-[22px] py-5 shadow-[var(--shadow)]"
          >
            <div className="text-[13px] text-ink-3">{k.label}</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                className={cn(
                  "font-display text-[38px] font-semibold leading-tight tracking-[-0.015em] [font-variant-numeric:lining-nums]",
                  k.accent ? "text-brand-text" : "text-ink",
                )}
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                <CountUp value={k.amount} format={k.format} />
              </span>
              <span className="text-ink-3">{k.unit}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <section
            data-reveal=""
            aria-labelledby="best-sessions"
            className={CARD}
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="best-sessions"
                className="text-[18px] font-semibold tracking-[-0.02em] text-ink"
              >
                {t("dashboardTab.topSessions")}
              </h2>
              {sessions.length > topSessions.length && (
                <button
                  type="button"
                  onClick={() => onNavigate("sessions")}
                  className="h-11 rounded-full bg-paper-3 px-3.5 text-[13px] text-ink cursor-pointer hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-brand sm:h-9"
                >
                  {p("viewAllCount", { count: sessions.length })}
                </button>
              )}
            </div>
            {topSessions.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-[13px] text-ink-3">
                  {t("dashboardTab.noSessionsYet")}
                </p>
                <FaiscaNote kind="party" />
              </div>
            ) : (
              <ol className="mt-3.5 flex flex-col gap-1.5">
                {topSessions.map((s, i) => {
                  const value = parseInt(s.balance, 10);
                  return (
                    <li
                      key={s.id}
                      className={cn(
                        "flex flex-wrap items-center gap-x-3.5 gap-y-2 rounded-[20px] px-3.5 py-3",
                        i === 0 && "bg-paper-3",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
                          i === 0
                            ? "bg-gold-tint text-gold-text"
                            : "bg-paper-3 text-ink-3",
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 basis-40">
                        <span className="block truncate font-semibold text-ink">
                          {s.huntName}
                        </span>
                        <span className="block text-[12px] text-ink-3">
                          {formatShortDate(s.huntDate, locale)}
                          {s.duration ? ` · ${formatDuration(s.duration)}` : ""}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className="hidden h-2 w-40 rounded-full bg-paper-4 sm:block"
                      >
                        <span
                          className="block h-full rounded-full bg-brand"
                          style={{
                            width: `${(Math.abs(value) / topValue) * 100}%`,
                          }}
                        />
                      </span>
                      <span className="w-24 text-right font-semibold text-brand-text [font-variant-numeric:tabular-nums]">
                        {formatGoldKk(value, locale)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <section
            data-reveal=""
            aria-labelledby="month-balance"
            className={CARD}
          >
            <h2
              id="month-balance"
              className="text-[18px] font-semibold tracking-[-0.02em] text-ink"
            >
              {p("monthBalance")}
            </h2>
            {monthEntries.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-ink-3">
                {t("dashboardTab.noSessionsYet")}
              </p>
            ) : (
              <ul className="mt-4 flex flex-col gap-3">
                {monthEntries.map(([key, value]) => (
                  <li
                    key={key}
                    className="grid grid-cols-[60px_minmax(0,1fr)_90px] items-center gap-3.5"
                  >
                    <span className="text-[13px] text-ink-3">
                      {formatMonthShort(`${key}-15`, locale)}
                    </span>
                    <span
                      aria-hidden="true"
                      className="h-7 rounded-[10px] bg-paper-3"
                    >
                      <span
                        className={cn(
                          "block h-full rounded-[10px]",
                          value < 0 ? "bg-danger" : "bg-brand",
                        )}
                        style={{
                          width: `${(Math.abs(value) / maxBar) * 100}%`,
                        }}
                      />
                    </span>
                    <span className="text-right font-semibold text-ink [font-variant-numeric:tabular-nums]">
                      {formatGoldKk(value, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <PartyMembersCard party={party} isOwner={isOwner} />
          <GroupStrengthCard sessionCount={sessionCount} />
        </aside>
      </div>
    </>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export const PartyDashboardView = () => {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const p = useTranslations("Dashboard.PartyTrackerPage.panel");
  const locale = useLocale() as AppLocale;
  const params = useParams();
  const partyId = params.id as string;
  // Deep link from a hunt's "Split" button: ?tab=balance&hunt=<session id>.
  const searchParams = useSearchParams();
  const focusHuntId = searchParams.get("hunt") ?? undefined;
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    const tab = searchParams.get("tab");
    return tab === "balance" || tab === "drops" ? tab : "dashboard";
  });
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
        label: formatMonthYear(currentDate, locale),
      });
      currentDate.setMonth(currentDate.getMonth() + 1);
    }
    return months.reverse();
  };

  const monthOptions = party ? getMonthsList(party.createdAt) : [];

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
        <Skeleton className="h-52 rounded-[36px]" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-24 rounded-[24px]" />
          ))}
        </div>
      </div>
    );
  }

  if (!party) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-7 py-12">
        <h1
          className="font-display text-[32px] font-semibold text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("partyNotFound")}
        </h1>
        <Link href="/dashboard/party" className={PILL_SOFT}>
          <ChevronLeftIcon size={14} />
          {t("buttons.backToParties")}
        </Link>
      </div>
    );
  }

  // Resolved server-side: the session only knows the OAuth id and email.
  const isOwner = isPartyOwner(party);

  const TABS: { key: Tab; label: string }[] = [
    { key: "dashboard", label: p("tabs.dashboard") },
    { key: "sessions", label: p("tabs.sessions") },
    { key: "drops", label: p("tabs.drops") },
    { key: "balance", label: p("tabs.balance") },
    { key: "members", label: p("tabs.members") },
  ];

  const periodOptions = [
    { key: undefined, label: t("periods.all") },
    { key: "week", label: t("periods.week") },
    { key: "month", label: t("periods.month") },
    { key: "year", label: t("periods.year") },
  ];

  const showFilter = activeTab !== "members" && activeTab !== "dashboard";
  const world = party.members[0]?.character.world;
  const publicPath =
    party.isPublic && party.slug ? `/party/${party.slug}` : null;

  // Sessions come newest first; the share image shows the latest hunt.
  const latestSessionId = sessions?.[0]?.id;

  const sharePublicLink = async () => {
    if (!publicPath) return;
    await navigator.clipboard.writeText(
      `${window.location.origin}/${locale}${publicPath}`,
    );
    toast.success(p("shareCopied"));
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <section
        className="flex flex-col gap-5 rounded-[36px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:p-7"
        style={{
          backgroundImage:
            "radial-gradient(70% 120% at 100% 0%, color-mix(in srgb, var(--brand) 20%, transparent), transparent 60%)",
        }}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1
                className="font-display text-[clamp(30px,5vw,40px)] font-semibold leading-[1.1] tracking-[-0.015em] text-ink"
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {party.name}
              </h1>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-[12px]",
                  party.isPublic
                    ? "bg-brand-tint text-brand-text"
                    : "bg-paper-3 text-ink-3",
                )}
              >
                {party.isPublic ? t("publicBadge") : p("private")}
              </span>
            </div>
            <div className="mt-1 text-[13px] text-ink-3">
              {world
                ? p("subtitle", {
                    world,
                    date: formatShortDate(party.createdAt, locale),
                  })
                : formatShortDate(party.createdAt, locale)}
              {publicPath && ` · tibiarise.app${publicPath}`}
            </div>
            {party.description && (
              <p className="mt-2 text-[13px] text-ink-3">{party.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("sessions")}
              className="inline-flex h-11 items-center rounded-full bg-brand px-[18px] text-[14px] font-semibold text-[#0D0E10] cursor-pointer hover:opacity-90"
            >
              {p("registerHunt")}
            </button>
            <Link href="/tools/loot-split" className={PILL_SOFT}>
              {t("dashboardTab.lootSplit")}
            </Link>
            {publicPath && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className={PILL_SOFT}>
                    {p("share")}
                    <ChevronDownIcon size={10} aria-hidden="true" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-[18px]">
                  <DropdownMenuItem
                    onSelect={sharePublicLink}
                    className="min-h-11 cursor-pointer rounded-[12px]"
                  >
                    {p("copyLink")}
                  </DropdownMenuItem>
                  {latestSessionId && (
                    <DropdownMenuItem
                      asChild
                      className="min-h-11 cursor-pointer rounded-[12px]"
                    >
                      <a
                        href={`/api/og/loot/${latestSessionId}?locale=${locale}`}
                        download={`tibiarise-${party.slug ?? "party"}-loot.png`}
                      >
                        {p("downloadImage")}
                      </a>
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {isOwner && (
              <>
                <PartyVisibilityToggle
                  partyId={party.id}
                  isPublic={party.isPublic}
                  slug={party.slug}
                />
                <PartyPublicViewSelect
                  partyId={party.id}
                  publicView={party.publicView}
                />
              </>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label={p("tabsLabel")}
          className="relative flex flex-wrap gap-0.5 self-start rounded-full bg-paper-3 p-1"
        >
          <ActiveIndicator className="bg-paper-2" />
          {TABS.map((tab) => (
            <button
              key={tab.key}
              id={`party-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              aria-controls="party-tabpanel"
              tabIndex={activeTab === tab.key ? 0 : -1}
              onClick={() => setActiveTab(tab.key)}
              onKeyDown={(event) => {
                const index = TABS.findIndex((x) => x.key === tab.key);
                const step =
                  event.key === "ArrowRight"
                    ? 1
                    : event.key === "ArrowLeft"
                      ? -1
                      : 0;
                if (!step) return;
                event.preventDefault();
                const next = TABS[(index + step + TABS.length) % TABS.length];
                setActiveTab(next.key);
                document.getElementById(`party-tab-${next.key}`)?.focus();
              }}
              className={cn(
                "relative h-11 whitespace-nowrap rounded-full px-4 text-[13px] press cursor-pointer focus-visible:outline-2 focus-visible:outline-brand sm:h-[34px]",
                activeTab === tab.key
                  ? "font-medium text-ink"
                  : "text-ink-3 hover:text-ink",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {showFilter && (
        <section
          aria-label={p("period")}
          className="flex flex-wrap items-center gap-2 rounded-[24px] bg-paper-2 p-2.5 shadow-[var(--shadow)]"
        >
          <div
            role="group"
            aria-label={p("period")}
            className="flex flex-wrap gap-0.5 rounded-full bg-paper-3 p-1"
          >
            {periodOptions.map((opt) => (
              <button
                key={opt.key ?? "all"}
                type="button"
                aria-pressed={period === opt.key}
                onClick={() => setPeriod(opt.key)}
                className={cn(
                  "h-11 whitespace-nowrap rounded-full px-3.5 text-[13px] press cursor-pointer focus-visible:outline-2 focus-visible:outline-brand sm:h-[34px]",
                  period === opt.key
                    ? "bg-paper-2 font-medium text-ink"
                    : "text-ink-3 hover:text-ink",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Select
            value={period?.includes("-") ? period : "__none__"}
            onValueChange={(value) =>
              setPeriod(value === "__none__" ? undefined : value)
            }
          >
            <SelectTrigger className="h-11 w-auto gap-2 rounded-full border-0 bg-paper-3 px-4 text-[13px] text-ink">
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
        </section>
      )}

      <div
        id="party-tabpanel"
        role="tabpanel"
        aria-labelledby={`party-tab-${activeTab}`}
        className="flex flex-col gap-4"
      >
        {activeTab === "dashboard" && (
          <PartyDashboardTab
            balance={balance}
            sessions={sessions ?? []}
            party={party}
            isOwner={isOwner}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === "members" && (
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
            partyPlayerMappings={party.playerMappings}
          />
        )}
        {activeTab === "drops" && (
          <DropsTab partyId={partyId} period={period} members={party.members} />
        )}
        {activeTab === "balance" && (
          <BalanceTab
            focusHuntId={focusHuntId}
            partyId={partyId}
            period={period}
            members={party.members}
            partyPlayerMappings={party.playerMappings}
          />
        )}
      </div>
    </div>
  );
};
