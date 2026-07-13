"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Skeleton,
  TooltipContent,
  TooltipTrigger,
  Tooltip as UITooltip,
} from "@tibiarise/ui";
import { ChevronLeftIcon } from "lucide-react";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/routing";

// ─── Types ──────────────────────────────────────────────────────────────────

interface PublicPartyData {
  party: {
    id: string;
    name: string;
    description: string | null;
    slug: string | null;
    isPublic: boolean;
    createdAt: string;
    members: {
      id: string;
      isLeader: boolean;
      character: {
        id: string;
        name: string;
        world: string;
        level: number;
        vocation: string;
        dailyExperience: {
          date: string;
          value: string;
          level: number;
        }[];
      } | null;
      user: { id: string; email: string };
    }[];
  };
  recentDrops: {
    id: string;
    itemName: string;
    itemId?: number;
    quantity: number;
    value: number;
    source?: string;
    droppedAt: string;
    currency: "GOLD" | "TIBIA_COIN";
  }[];
  recentSessions: {
    id: string;
    huntName: string;
    huntDate: string;
    duration: number | null;
    loot: string;
    supplies: string;
    balance: string;
  }[];
  stats: {
    dropCount: number;
  };
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  if (Math.abs(n) >= 1_000_000_000)
    return `${(n / 1_000_000_000).toFixed(2).replace(/\.?0+$/, "")}kkk`;
  if (Math.abs(n) >= 1_000_000)
    return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}kk`;
  if (Math.abs(n) >= 1_000)
    return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return n.toString();
}

function formatDate(date: string, locale?: string): string {
  return new Date(date).toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatWikiName(name: string): string {
  return name
    .split(" ")
    .map((word, index) => {
      if (word.startsWith("(")) {
        return `(${word.charAt(1).toUpperCase()}${word.slice(2)}`;
      }
      const lowerWord = word.toLowerCase();
      if (
        index !== 0 &&
        ["of", "the", "and", "in", "on", "at", "to", "for"].includes(lowerWord)
      ) {
        return lowerWord;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join("_")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
}

// ─── Main Component ──────────────────────────────────────────────────────────

export const PublicPartyView = () => {
  const t = useTranslations("PublicParty");
  const locale = useLocale();
  const params = useParams();
  const slug = params.slug as string;

  const { data, isLoading, error } = useQuery<PublicPartyData>({
    queryKey: ["publicParty", slug],
    queryFn: async () => {
      const res = await fetch(`/api/party/${slug}`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
    enabled: !!slug,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="pb-12">
        <div className="mx-6 mt-5 mb-6 bg-paper-2 border border-border rounded-md p-5 flex items-center gap-4">
          <Skeleton className="w-16 h-16 rounded-sm flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-5 w-32 rounded" />
              <Skeleton className="h-4 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-48 rounded" />
          </div>
          <div className="flex items-center gap-5">
            <Skeleton className="h-3.5 w-24 rounded" />
            <Skeleton className="h-3.5 w-28 rounded" />
          </div>
        </div>
        <div
          className="px-6 grid gap-5"
          style={{ gridTemplateColumns: "1fr 280px" }}
        >
          <div className="space-y-6">
            <div className="bg-paper-2 border border-border rounded-md p-4 space-y-4">
              <Skeleton className="h-4 w-48 rounded" />
              <div className="grid grid-cols-4 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 rounded-md" />
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <Skeleton className="h-4 w-40 rounded" />
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 rounded-md" />
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square rounded-sm" />
              ))}
            </div>
            <Skeleton className="h-32 rounded-md" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4">
        <div className="w-12 h-12 rounded-md bg-paper-2 border border-border flex items-center justify-center">
          <svg
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            viewBox="0 0 24 24"
            className="text-ink-4"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        </div>
        <div className="text-center">
          <div className="text-[15px] font-medium text-ink mb-1">
            {t("notFound.title")}
          </div>
          <div className="font-mono text-[12px] text-ink-3">
            {t("notFound.description")}
          </div>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-sans text-[13px] font-medium bg-paper-2 border border-border-strong text-ink-2 rounded-sm px-4 py-2 hover:text-ink transition-colors"
        >
          <ChevronLeftIcon size={13} />
          {t("notFound.backButton")}
        </Link>
      </div>
    );
  }

  const { party, recentDrops, recentSessions } = data;

  // Compute XP contributions
  const xpContribution = party.members
    .map((m) => {
      if (!m.character || m.character.dailyExperience.length < 2) {
        return { name: m.character?.name || m.user.email.split("@")[0], xp: 0 };
      }
      const sorted = [...m.character.dailyExperience].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
      );
      return {
        name: m.character.name,
        xp: Number(sorted[sorted.length - 1].value) - Number(sorted[0].value),
      };
    })
    .sort((a, b) => b.xp - a.xp);

  const totalXp = xpContribution.reduce((acc, m) => acc + m.xp, 0);
  const maxXp = Math.max(...xpContribution.map((m) => m.xp), 1);
  const totalTime = recentSessions.reduce(
    (acc, s) => acc + (s.duration || 0),
    0,
  );

  const huntCounts: Record<string, number> = {};
  recentSessions.forEach((s) => {
    huntCounts[s.huntName] = (huntCounts[s.huntName] || 0) + 1;
  });
  const favoriteHunt = Object.entries(huntCounts).sort(
    (a, b) => b[1] - a[1],
  )[0]?.[0];

  // Timeline events
  const timelineEvents = [
    ...recentSessions.map((s) => ({
      type: "hunt" as const,
      date: new Date(s.huntDate),
      data: s,
    })),
    ...recentDrops.map((d) => ({
      type: "drop" as const,
      date: new Date(d.droppedAt),
      data: d,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  // Unique drops for the grid
  const uniqueDrops = Object.values(
    recentDrops.reduce(
      (acc, drop) => {
        if (!acc[drop.itemName]) acc[drop.itemName] = { ...drop, count: 0 };
        acc[drop.itemName].count += drop.quantity;
        if (new Date(drop.droppedAt) > new Date(acc[drop.itemName].droppedAt)) {
          acc[drop.itemName] = { ...drop, count: acc[drop.itemName].count };
        }
        return acc;
      },
      {} as Record<string, (typeof recentDrops)[0] & { count: number }>,
    ),
  ).sort(
    (a, b) => new Date(b.droppedAt).getTime() - new Date(a.droppedAt).getTime(),
  );

  return (
    <div className="pb-12">
      {/* ── Party header card ── */}
      <div className="mx-6 mt-5 mb-6 bg-paper-2 border border-border rounded-md p-5 flex items-center gap-4">
        <div className="w-16 h-16 rounded-sm bg-paper-3 border border-border-strong flex items-center justify-center font-sans text-[28px] font-light text-ink flex-shrink-0">
          {party.name.charAt(0)}
        </div>
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="font-sans text-[22px] font-medium tracking-[-0.025em] text-ink">
              {party.name}
            </span>
            <span className="font-mono text-[9px] bg-paper-3 text-ink-3 border border-border-strong px-[9px] py-[3px] rounded-full font-medium tracking-[0.07em] uppercase">
              {t("header.publicBadge")}
            </span>
          </div>
          <div className="font-mono text-[11px] text-ink-3">
            {party.members[0]?.character?.world ?? "—"} · /party/{party.slug}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-5">
          <div className="flex items-center gap-1.5">
            <svg
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
              className="text-ink-3"
            >
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span className="font-mono text-[11px] text-ink-3">
              {t("header.members", { count: party.members.length })}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <svg
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
              className="text-sage"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            <span className="font-mono text-[11px] text-ink-3">
              {t("header.drops", { count: recentDrops.length })}
            </span>
          </div>
        </div>
      </div>

      {/* ── Two-column layout ── */}
      <div
        className="px-6 grid gap-5"
        style={{ gridTemplateColumns: "1fr 280px" }}
      >
        {/* Left column */}
        <div className="flex flex-col gap-6">
          {/* Performance section */}
          <div>
            <div className="flex items-center gap-2 mb-3.5">
              <svg
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                className="text-ink-3"
              >
                <path d="M3 3v18h18" />
                <path d="m7 16 4-4 4 4 4-4" />
              </svg>
              <span className="text-[14px] font-medium text-ink">
                {t("stats.title")}
              </span>
            </div>

            <div
              className="grid gap-3"
              style={{ gridTemplateColumns: "auto auto 1fr auto" }}
            >
              {/* XP total */}
              <div className="bg-paper-2 border border-border rounded-md p-[14px_18px] min-w-[130px]">
                <div className="font-mono text-[8px] text-ink-4 uppercase tracking-[0.09em] mb-2">
                  {t("stats.totalXP")}
                </div>
                <div className="font-sans text-[26px] font-medium tracking-[-0.03em] text-ink leading-none">
                  {fmt(totalXp)}
                </div>
              </div>
              {/* Hunt time */}
              <div className="bg-paper-2 border border-border rounded-md p-[14px_18px] min-w-[130px]">
                <div className="flex items-center gap-1.5 mb-2">
                  <svg
                    width="11"
                    height="11"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    viewBox="0 0 24 24"
                    className="text-ink-4"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  <div className="font-mono text-[8px] text-ink-4 uppercase tracking-[0.09em]">
                    {t("stats.totalTime")}
                  </div>
                </div>
                <div className="font-sans text-[26px] font-medium tracking-[-0.03em] text-ink leading-none">
                  {Math.floor(totalTime / 60)}h {totalTime % 60}m
                </div>
              </div>
              {/* Per-player XP bars */}
              <div className="bg-paper-2 border border-border rounded-md p-[14px_18px]">
                <div className="font-mono text-[8px] text-ink-4 uppercase tracking-[0.09em] mb-3">
                  {t("stats.xpBreakdown")}
                </div>
                <div className="flex flex-col gap-1.5">
                  {xpContribution.map((m) => (
                    <div key={m.name} className="flex items-center gap-2">
                      <div className="font-mono text-[10px] text-ink-3 w-11 text-right flex-shrink-0 truncate">
                        {m.name.split(" ")[0]}
                      </div>
                      <div className="flex-1 h-1.5 bg-paper-3 rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-ink rounded-sm"
                          style={{
                            width: `${maxXp > 0 ? Math.round((m.xp / maxXp) * 100) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              {/* Favorite hunt */}
              <div className="bg-paper-2 border border-border rounded-md p-[14px_18px] min-w-[120px]">
                <div className="font-mono text-[8px] text-ink-4 uppercase tracking-[0.09em] mb-2">
                  {t("stats.mostHunted")}
                </div>
                <div className="text-[15px] font-medium text-ink tracking-[-0.01em]">
                  {favoriteHunt || "—"}
                </div>
              </div>
            </div>
          </div>

          {/* Members section */}
          <div>
            <div className="flex items-center gap-2 mb-3.5">
              <svg
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                className="text-ink-3"
              >
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span className="text-[14px] font-medium text-ink">
                {t("members.title")}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {party.members.map((member) => (
                <MemberCard key={member.id} member={member} t={t} />
              ))}
            </div>
          </div>

          {/* Timeline */}
          {timelineEvents.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <svg
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                  className="text-ink-3"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span className="text-[14px] font-medium text-ink">
                  {t("timeline.title")}
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {timelineEvents.map((event, i) => (
                  <div key={i} className="flex gap-3.5 items-start">
                    {event.type === "hunt" ? (
                      <div className="w-5 h-5 rounded-full bg-ink flex-shrink-0 mt-0.5 flex items-center justify-center">
                        <div className="w-1.5 h-1.5 rounded-full bg-paper" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-sm bg-sage flex-shrink-0 mt-0.5 flex items-center justify-center">
                        <svg
                          width="10"
                          height="10"
                          fill="none"
                          stroke="white"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="font-mono text-[10px] text-ink-4 mb-1.5">
                        {event.date.toLocaleDateString(locale, {
                          day: "2-digit",
                          month: "short",
                        })}{" "}
                        ·{" "}
                        {event.date.toLocaleTimeString(locale, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                      <div className="bg-paper-2 border border-border rounded-sm px-3.5 py-2.5">
                        {event.type === "hunt" ? (
                          <>
                            <div className="text-[13px] font-medium text-ink mb-0.5">
                              {t("timeline.hunt", {
                                name: (event.data as any).huntName,
                              })}
                            </div>
                            {(event.data as any).duration && (
                              <div className="font-mono text-[11px] text-ink-3">
                                {t("timeline.duration", {
                                  duration: `${Math.floor((event.data as any).duration / 60)}h ${(event.data as any).duration % 60}m`,
                                })}
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <div className="text-[13px] font-medium text-ink mb-0.5">
                              {t.rich("timeline.looted", {
                                amount: (event.data as any).quantity,
                                item: (event.data as any).itemName,
                                highlight: (chunks) => (
                                  <span className="font-medium text-sage">
                                    {chunks}
                                  </span>
                                ),
                              })}
                            </div>
                            {(event.data as any).source && (
                              <div className="font-mono text-[11px] text-ink-3">
                                {t("timeline.source", {
                                  source: (event.data as any).source,
                                })}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-5">
          {/* Drop grid */}
          <div>
            <div className="flex items-center gap-2 mb-3.5">
              <svg
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                className="text-ink-3"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              <span className="text-[14px] font-medium text-ink">
                {t("drops.title")}
              </span>
            </div>
            {uniqueDrops.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {uniqueDrops.map((drop) => (
                  <DropItem
                    key={drop.id}
                    drop={drop}
                    count={drop.count}
                    t={t}
                    locale={locale}
                  />
                ))}
              </div>
            ) : (
              <div className="py-8 px-4 border border-dashed border-border rounded-md bg-paper-2 text-center">
                <p className="font-mono text-[12px] text-ink-3">
                  {t("drops.noDrops")}
                </p>
              </div>
            )}
          </div>

          {/* About card */}
          <div className="bg-paper-2 border border-border rounded-md p-[18px]">
            <div className="text-[13px] font-medium text-ink mb-2.5">
              {t("drops.aboutTitle")}
            </div>
            <div className="font-mono text-[11px] text-ink-3 leading-relaxed mb-3.5">
              {t("drops.aboutDescription")}
            </div>
            <div className="h-px bg-border mb-3" />
            <div className="font-mono text-[10px] text-ink-4">
              {t("header.createdOn", {
                date: formatDate(party.createdAt, locale),
              })}
            </div>
            <div className="font-mono text-[10px] text-sage mt-1 flex items-center gap-1.5">
              <svg
                width="10"
                height="10"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {t("header.verified")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Sub-components ─────────────────────────────────────────────────────────

function MemberCard({
  member,
  t,
}: {
  member: PublicPartyData["party"]["members"][0];
  t: ReturnType<typeof useTranslations<"PublicParty">>;
}) {
  const _locale = useLocale();
  const char = member.character;

  if (!char) {
    return (
      <div className="bg-paper-2 border border-border rounded-md p-[16px_18px]">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-7 h-7 rounded-full bg-paper-3 border border-border flex items-center justify-center font-mono text-[10px] text-ink-3 flex-shrink-0">
            ?
          </div>
          <div className="text-[13px] font-medium text-ink-2 truncate">
            {member.user.email.split("@")[0]}
          </div>
        </div>
        <div className="font-mono text-[11px] text-ink-3">
          {t("members.userNoChar")}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-paper-2 border border-border rounded-md p-[16px_18px]">
      <div className="flex items-center gap-2.5 mb-3">
        <div className="w-7 h-7 rounded-full bg-sage-light border-[1.5px] border-sage-mid flex items-center justify-center font-mono text-[10px] font-medium text-sage flex-shrink-0">
          {char.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <Link href={`/character/${char.name}`} target="_blank">
            <div className="text-[13px] font-medium text-ink truncate hover:text-sage transition-colors">
              {char.name}
            </div>
          </Link>
          <div className="font-mono text-[10px] text-ink-3 mt-0.5 truncate">
            {char.vocation} · {char.world}
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="font-mono text-[8px] text-ink-4 uppercase tracking-[0.08em]">
            {t("members.level")}
          </div>
          <div className="font-sans text-[18px] font-medium tracking-[-0.03em] text-ink leading-none">
            {char.level}
          </div>
        </div>
      </div>
      {/* Mini XP bar — static width since we don't have absolute XP progress data */}
      <div className="h-[3px] bg-paper-3 rounded-sm overflow-hidden">
        <div className="h-full bg-sage rounded-sm" style={{ width: "60%" }} />
      </div>
    </div>
  );
}

function DropItem({
  drop,
  count,
  t,
  locale,
}: {
  drop: PublicPartyData["recentDrops"][0];
  count?: number;
  t: ReturnType<typeof useTranslations<"PublicParty">>;
  locale: string;
}) {
  const imageUrl = drop.itemId
    ? `https://static.tibia.com/images/charactertrade/objects/${drop.itemId}.gif`
    : `https://tibia.fandom.com/wiki/Special:FilePath/${formatWikiName(drop.itemName)}.gif`;
  const [resolvedImageUrl, setResolvedImageUrl] = useState(imageUrl);
  const [fallbackTried, setFallbackTried] = useState(false);
  const [showBrokenStyle, setShowBrokenStyle] = useState(false);

  useEffect(() => {
    setResolvedImageUrl(imageUrl);
    setFallbackTried(false);
    setShowBrokenStyle(false);
  }, [imageUrl]);

  return (
    <UITooltip delayDuration={0}>
      <TooltipTrigger asChild>
        <div className="aspect-square bg-paper-3 border border-border rounded-sm flex items-center justify-center relative overflow-hidden cursor-help hover:bg-paper-2 hover:border-border-strong transition-colors">
          {(count || drop.quantity) > 1 && (
            <div className="absolute top-1 right-1 font-mono text-[8px] font-medium bg-paper-2 text-ink-3 border border-border px-1 rounded">
              {count || drop.quantity}x
            </div>
          )}
          <div className="p-1.5">
            <Image
              src={resolvedImageUrl}
              alt={drop.itemName}
              width={32}
              height={32}
              unoptimized
              className={`w-8 h-8 object-contain ${showBrokenStyle ? "opacity-40" : ""}`}
              loading="lazy"
              onError={() => {
                if (
                  !fallbackTried &&
                  resolvedImageUrl.includes("tibia.fandom.com")
                ) {
                  setResolvedImageUrl(
                    `https://www.tibiawiki.com.br/wiki/Special:FilePath/${formatWikiName(drop.itemName)}.gif`,
                  );
                  setFallbackTried(true);
                  return;
                }
                setResolvedImageUrl(
                  "https://static.tibia.com/images/charactertrade/objects/0.gif",
                );
                setShowBrokenStyle(true);
              }}
            />
          </div>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs p-3 max-w-[200px]">
        <p className="font-medium mb-1">{drop.itemName}</p>
        <div className="space-y-1 text-ink-3">
          <div className="flex items-center justify-between gap-4">
            <span>{t("drops.tooltip.date")}</span>
            <span className="text-ink">
              {formatDate(drop.droppedAt, locale)}
            </span>
          </div>
          {drop.source && (
            <div className="flex items-center justify-between gap-4">
              <span>{t("drops.tooltip.lootedFrom")}</span>
              <span className="text-ink font-medium">{drop.source}</span>
            </div>
          )}
        </div>
      </TooltipContent>
    </UITooltip>
  );
}
