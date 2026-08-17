"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  huntConsistency,
  huntUsage,
  memberLevelProgression,
  memberXpContributions,
  partyXpByDay,
  sessionTotals,
} from "@/domains/public-party";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { PublicPartyData } from "@/services/party/get-public-party";
import type { WorldPartyRankEntry } from "@/services/party/get-world-party-ranking";
import {
  formatDate,
  formatDay,
  formatDuration,
  formatShort,
  percent,
} from "./format";
import { PartyHeader } from "./party-header";
import {
  EmptyPanel,
  HeroCard,
  HeroGrid,
  Meter,
  MetricLabel,
  Panel,
  SectionHeading,
  StatCard,
} from "./primitives";

const WINDOW_DAYS = 30;

export function PublicPartyXpView({
  data,
  worldRanking,
}: {
  data: PublicPartyData;
  worldRanking: WorldPartyRankEntry[];
}) {
  const t = useTranslations("PublicParty");
  const locale = useLocale();
  const { party, recentSessions } = data;

  const metrics = useMemo(() => {
    const daily = partyXpByDay(party.members, WINDOW_DAYS);
    const totals = sessionTotals(recentSessions);
    const contributions = memberXpContributions(party.members);
    const totalXp = contributions.reduce((sum, member) => sum + member.xp, 0);

    return {
      daily,
      totals,
      contributions,
      totalXp,
      hours: totals.minutes / 60,
      xpPerHour: totals.minutes > 0 ? totalXp / (totals.minutes / 60) : 0,
      progression: memberLevelProgression(party.members),
      consistency: huntConsistency(daily),
      hunts: huntUsage(recentSessions),
    };
  }, [party.members, recentSessions]);

  const {
    daily,
    totals,
    contributions,
    totalXp,
    xpPerHour,
    progression,
    consistency,
    hunts,
  } = metrics;

  const maxDaily = Math.max(...daily.map((day) => day.xp), 1);
  const bestDay = daily.reduce<(typeof daily)[number] | null>(
    (best, day) => (best === null || day.xp > best.xp ? day : best),
    null,
  );
  const averageDaily = daily.length
    ? daily.reduce((sum, day) => sum + day.xp, 0) / daily.length
    : 0;
  const idleDays = daily.filter((day) => day.xp === 0).length;
  const levelsGained = progression.reduce(
    (sum, member) => sum + Math.max(0, member.levelsGained),
    0,
  );
  const world = party.members[0]?.character.world ?? "—";

  return (
    <div className="max-w-[1120px] mx-auto px-6 pb-16">
      <PartyHeader
        name={party.name}
        kindLabel={t("kind.xp")}
        world={world}
        slug={party.slug}
        createdLabel={t("header.createdOn", {
          date: formatDate(party.createdAt, locale),
        })}
        description={party.description}
        memberNames={party.members.map((member) => member.character.name)}
        meta={`${t("header.members", { count: party.members.length })} · ${t(
          "header.sessions",
          { count: totals.count },
        )}`}
      />

      <HeroGrid>
        <HeroCard
          label={t("stats.xpTotal", { days: WINDOW_DAYS })}
          value={formatShort(totalXp)}
          footnote={
            xpPerHour > 0
              ? t("stats.xpPerHourFootnote", { value: formatShort(xpPerHour) })
              : undefined
          }
          footnoteTone="positive"
        />
        <StatCard
          label={t("stats.xpPerHour")}
          value={xpPerHour > 0 ? formatShort(xpPerHour) : "—"}
        />
        <StatCard
          label={t("stats.huntTime")}
          value={totals.minutes > 0 ? formatDuration(totals.minutes) : "—"}
        />
        <StatCard
          label={t("stats.streak")}
          value={t("stats.days", { count: consistency.currentStreak })}
        />
      </HeroGrid>

      <div className="grid gap-7 items-start grid-cols-1 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-8 min-w-0">
          {/* ── XP per day ── */}
          <section>
            <SectionHeading
              title={t("xp.dailyTitle")}
              meta={t("xp.dailyMeta", {
                days: WINDOW_DAYS,
                avg: formatShort(averageDaily),
              })}
            />
            {daily.length > 0 ? (
              <>
                <div className="bg-paper-2 border border-border rounded-md px-[22px] pt-5 pb-3.5">
                  <div className="flex items-end gap-[5px] h-[180px]">
                    {daily.map((day) => (
                      <div
                        key={day.date}
                        title={`${formatDay(day.date, locale)} · ${formatShort(day.xp)}`}
                        className={cn(
                          "flex-1 rounded-t-[2px]",
                          day.xp === 0
                            ? "bg-paper-4 rounded-[2px]"
                            : day.date === bestDay?.date
                              ? "bg-sage"
                              : "bg-ink",
                        )}
                        style={{
                          height:
                            day.xp === 0
                              ? "2px"
                              : `${Math.max(4, (day.xp / maxDaily) * 100)}%`,
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between mt-2.5 pt-2.5 border-t border-border font-mono text-[11px] text-ink-4">
                    <span>{formatDay(daily[0].date, locale)}</span>
                    <span>
                      {formatDay(
                        daily[Math.floor(daily.length / 2)].date,
                        locale,
                      )}
                    </span>
                    <span>
                      {formatDay(daily[daily.length - 1].date, locale)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-5 mt-2.5 font-mono text-[11px] text-ink-3">
                  {bestDay ? (
                    <span>
                      {t("xp.bestDay", {
                        date: formatDay(bestDay.date, locale),
                        xp: formatShort(bestDay.xp),
                      })}
                    </span>
                  ) : null}
                  <span>{t("xp.idleDays", { count: idleDays })}</span>
                </div>
              </>
            ) : (
              <EmptyPanel>{t("xp.noExperience")}</EmptyPanel>
            )}
          </section>

          {/* ── XP per member ── */}
          <section>
            <SectionHeading
              title={t("xp.memberTitle")}
              meta={t("xp.windowMeta", { days: WINDOW_DAYS })}
            />
            <Panel className="px-[22px] py-5 flex flex-col gap-[18px]">
              {contributions.map((member) => (
                <div key={member.name}>
                  <div className="flex items-baseline justify-between gap-4 mb-[7px]">
                    <span className="text-sm font-medium text-ink truncate">
                      {member.name}
                    </span>
                    <span className="font-mono text-[12px] text-ink-2 flex-shrink-0">
                      {formatShort(member.xp)} · {percent(member.share)}
                    </span>
                  </div>
                  <Meter
                    fraction={
                      contributions[0]?.xp ? member.xp / contributions[0].xp : 0
                    }
                  />
                </div>
              ))}
            </Panel>
          </section>

          {/* ── Level progression ── */}
          <section>
            <SectionHeading
              title={t("xp.levelTitle")}
              meta={t("xp.levelMeta", {
                count: levelsGained,
                days: WINDOW_DAYS,
              })}
            />
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
              {progression.map((member) => (
                <div
                  key={member.name}
                  className="bg-paper-2 border border-border rounded-md px-[18px] py-4"
                >
                  <div className="flex items-center gap-2.5 mb-3.5">
                    <div className="w-7 h-7 rounded-full bg-sage-light border-[1.5px] border-sage-mid flex items-center justify-center font-mono text-[10px] text-sage flex-shrink-0">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/character/${encodeURIComponent(member.name)}`}
                        className="text-sm font-medium text-ink hover:text-sage transition-colors block truncate"
                      >
                        {member.name}
                      </Link>
                      <div className="font-mono text-[11px] text-ink-3 mt-px truncate">
                        {member.vocation} · {member.world}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="font-mono text-[10px] tracking-[0.08em] uppercase text-ink-4">
                        {t("xp.level")}
                      </div>
                      <div className="text-[20px] font-medium tracking-[-0.03em] leading-none text-ink">
                        {member.level}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between font-mono text-[11px] text-ink-3 mb-1.5">
                    <span>
                      {t("xp.levelRange", {
                        from: member.fromLevel,
                        to: member.level,
                        days: WINDOW_DAYS,
                      })}
                    </span>
                    <span className="text-ink-2">
                      {member.levelsGained >= 0 ? "+" : ""}
                      {member.levelsGained}
                    </span>
                  </div>
                  <Meter fraction={member.progress} className="h-[3px]" />
                </div>
              ))}
            </div>
          </section>

          {/* ── Hunts ── */}
          <section>
            <SectionHeading
              title={t("xp.huntsTitle")}
              meta={t("header.sessions", { count: totals.count })}
            />
            {hunts.length > 0 ? (
              <div className="border border-border rounded-md overflow-hidden bg-paper-2">
                <div className="grid grid-cols-[1fr_90px_78px] sm:grid-cols-[1fr_150px_78px_110px] gap-3 items-center px-4 py-[11px] border-b border-border font-mono text-[11px] tracking-[0.09em] uppercase text-ink-3">
                  <div>{t("xp.huntsColumns.hunt")}</div>
                  <div className="hidden sm:block">
                    {t("xp.huntsColumns.share")}
                  </div>
                  <div className="text-right">
                    {t("xp.huntsColumns.sessions")}
                  </div>
                  <div className="text-right">
                    {t("xp.huntsColumns.balancePerHour")}
                  </div>
                </div>
                {hunts.map((hunt, index) => (
                  <div
                    key={hunt.name}
                    className={cn(
                      "grid grid-cols-[1fr_90px_78px] sm:grid-cols-[1fr_150px_78px_110px] gap-3 items-center px-4 py-3.5",
                      index < hunts.length - 1 && "border-b border-border",
                    )}
                  >
                    <div className="text-sm font-medium text-ink truncate">
                      {hunt.name}
                    </div>
                    <Meter fraction={hunt.share} className="hidden sm:block" />
                    <div className="font-mono text-[12px] text-right text-ink-2">
                      {hunt.sessions}
                    </div>
                    <div className="font-mono text-[13px] font-medium text-right text-ink">
                      {hunt.balancePerHour !== 0
                        ? formatShort(Math.round(hunt.balancePerHour))
                        : "—"}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyPanel>{t("xp.noSessions")}</EmptyPanel>
            )}
          </section>
        </div>

        {/* ── Sidebar ── */}
        <div className="flex flex-col gap-6">
          {consistency.trackedDays > 0 ? (
            <Panel>
              <div className="text-sm font-medium text-ink mb-1">
                {t("xp.consistencyTitle")}
              </div>
              <div className="font-mono text-[11px] text-ink-3 mb-4">
                {t("xp.consistencyMeta", {
                  active: consistency.activeDays,
                  total: consistency.trackedDays,
                })}
              </div>
              <div className="grid grid-cols-6 gap-[5px]">
                {consistency.days.map((day, index) => (
                  <div
                    key={day.date}
                    title={formatDay(day.date, locale)}
                    className={cn(
                      "aspect-square rounded-[3px]",
                      !day.active
                        ? "bg-paper-3 border border-border"
                        : index === consistency.days.length - 1
                          ? "bg-sage"
                          : "bg-ink",
                    )}
                  />
                ))}
              </div>
              <div className="h-px bg-border my-4" />
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[11px] text-ink-3">
                  {t("xp.currentStreak")}
                </span>
                <span className="font-mono text-[13px] font-medium text-ink">
                  {t("stats.days", { count: consistency.currentStreak })}
                </span>
              </div>
              <div className="flex items-baseline justify-between mt-1.5">
                <span className="font-mono text-[11px] text-ink-3">
                  {t("xp.bestStreak")}
                </span>
                <span className="font-mono text-[13px] font-medium text-ink">
                  {t("stats.days", { count: consistency.bestStreak })}
                </span>
              </div>
            </Panel>
          ) : null}

          {worldRanking.length > 1 ? (
            <section>
              <div className="mb-3.5">
                <h2 className="m-0 mb-[3px] text-[15px] font-medium text-ink">
                  {t("xp.worldTitle", { world })}
                </h2>
                <span className="font-mono text-[11px] text-ink-3">
                  {t("xp.worldMeta", { days: WINDOW_DAYS })}
                </span>
              </div>
              <div className="border border-border rounded-md overflow-hidden bg-paper-2">
                {worldRanking.map((entry, index) => {
                  const isCurrent = entry.slug === party.slug;
                  return (
                    <Link
                      key={entry.slug}
                      href={`/party/${entry.slug}`}
                      className={cn(
                        "grid grid-cols-[22px_1fr_auto] gap-2.5 items-center px-3.5 py-3",
                        index < worldRanking.length - 1 &&
                          "border-b border-border",
                        isCurrent && "bg-sage-light",
                      )}
                    >
                      <span
                        className={cn(
                          "font-mono text-[11px]",
                          isCurrent ? "text-sage" : "text-ink-4",
                        )}
                      >
                        {entry.rank}
                      </span>
                      <span
                        className={cn(
                          "text-[13px] truncate",
                          isCurrent ? "font-medium text-ink" : "text-ink-2",
                        )}
                      >
                        {entry.name}
                      </span>
                      <span
                        className={cn(
                          "font-mono text-[12px]",
                          isCurrent ? "font-medium text-sage" : "text-ink-2",
                        )}
                      >
                        {formatShort(entry.xp)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ) : null}

          <Panel>
            <div className="text-sm font-medium text-ink mb-2.5">
              {t("drops.aboutTitle")}
            </div>
            <MetricLabel className="normal-case tracking-normal text-[12px] leading-[1.65] font-mono text-ink-3">
              {t("about.xpDescription")}
            </MetricLabel>
            <div className="h-px bg-border mt-3.5 mb-3" />
            <div className="font-mono text-[11px] text-ink-4">
              {t("header.createdOn", {
                date: formatDate(party.createdAt, locale),
              })}
            </div>
            {daily.length > 0 ? (
              <div className="font-mono text-[11px] text-ink-3 mt-1">
                {t("about.lastSync", {
                  date: formatDate(daily[daily.length - 1].date, locale),
                })}
              </div>
            ) : null}
          </Panel>
        </div>
      </div>
    </div>
  );
}
