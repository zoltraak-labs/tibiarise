"use client";

import {
  SoftTable,
  SoftTableBody,
  SoftTableCell,
  SoftTableHead,
  SoftTableHeaderCell,
  SoftTableRow,
  VocationAvatar,
} from "@tibiarise/ui";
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
import type { AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PublicPartyData } from "@/services/party/get-public-party";
import type { WorldPartyRankEntry } from "@/services/party/get-world-party-ranking";
import {
  formatCount,
  formatDate,
  formatDay,
  formatDuration,
  formatGold,
  formatXp,
  percent,
  splitUnit,
} from "./format";
import { PartyHeader } from "./party-header";
import {
  EmptyPanel,
  Kpi,
  KpiGrid,
  Meter,
  Panel,
  SectionHeading,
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
  const locale = useLocale() as AppLocale;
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
      xpPerHour: totals.minutes > 0 ? totalXp / (totals.minutes / 60) : 0,
      progression: memberLevelProgression(party.members),
      consistency: huntConsistency(daily),
      hunts: huntUsage(recentSessions),
    };
  }, [party.members, recentSessions]);
  const photoByName = useMemo(
    () =>
      new Map(
        party.members.map((member) => [
          member.character.name,
          member.character.photoUrl,
        ]),
      ),
    [party.members],
  );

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
  const totalXpParts = splitUnit(formatXp(totalXp, locale));
  const xpPerHourParts = splitUnit(formatXp(xpPerHour, locale));
  const lastDayIndex = consistency.days.length - 1;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <PartyHeader
        name={party.name}
        kindLabel={t("kind.xp")}
        world={world}
        slug={party.slug}
        createdLabel={t("header.createdOn", {
          date: formatDate(party.createdAt, locale),
        })}
        description={party.description}
        members={party.members.map((member) => ({
          name: member.character.name,
          vocation: member.character.vocation,
          photoUrl: member.character.photoUrl,
        }))}
        meta={`${t("header.members", { count: party.members.length })} · ${t(
          "header.sessions",
          { count: totals.count },
        )}`}
      />

      <KpiGrid label={t("summaryLabel")}>
        <Kpi
          label={t("stats.xpTotal", { days: WINDOW_DAYS })}
          value={totalXp > 0 ? totalXpParts.value : "—"}
          unit={totalXpParts.unit}
          detail={formatCount(totalXp, locale)}
          accent
        />
        <Kpi
          label={t("stats.xpPerHour")}
          value={xpPerHour > 0 ? xpPerHourParts.value : "—"}
          unit={xpPerHourParts.unit}
        />
        <Kpi
          label={t("stats.huntTime")}
          value={totals.minutes > 0 ? formatDuration(totals.minutes) : "—"}
        />
        <Kpi
          label={t("stats.streak")}
          value={formatCount(consistency.currentStreak, locale)}
          unit={t("stats.daysUnit", { count: consistency.currentStreak })}
        />
      </KpiGrid>

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          {/* XP per day */}
          <Panel labelledBy="xp-daily">
            <SectionHeading
              id="xp-daily"
              title={t("xp.dailyTitle")}
              meta={t("xp.dailyMeta", {
                days: WINDOW_DAYS,
                avg: formatXp(averageDaily, locale),
              })}
            />
            {daily.length > 0 ? (
              <>
                <div
                  role="img"
                  aria-label={t("xp.chartLabel", {
                    days: WINDOW_DAYS,
                    avg: formatXp(averageDaily, locale),
                  })}
                  className="flex h-[180px] items-end gap-[3px] sm:gap-[5px]"
                >
                  {daily.map((day) => (
                    <div
                      key={day.date}
                      title={`${formatDay(day.date, locale)} · ${formatXp(day.xp, locale)}`}
                      className={cn(
                        "flex-1 rounded-full",
                        day.xp === 0
                          ? "bg-ink-4"
                          : day.date === bestDay?.date
                            ? "bg-brand"
                            : "bg-brand/45",
                      )}
                      style={{
                        height:
                          day.xp === 0
                            ? "4px"
                            : `${Math.max(4, (day.xp / maxDaily) * 100)}%`,
                      }}
                    />
                  ))}
                </div>
                <div className="mt-2.5 flex justify-between font-mono text-[12px] text-ink-2">
                  <span>{formatDay(daily[0].date, locale)}</span>
                  <span>
                    {formatDay(
                      daily[Math.floor(daily.length / 2)].date,
                      locale,
                    )}
                  </span>
                  <span>{formatDay(daily[daily.length - 1].date, locale)}</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {bestDay ? (
                    <span className="rounded-full bg-brand-tint px-3 py-[5px] text-[13px] text-brand-text">
                      {t("xp.bestDay", {
                        date: formatDay(bestDay.date, locale),
                        xp: formatXp(bestDay.xp, locale),
                      })}
                    </span>
                  ) : null}
                  <span className="rounded-full bg-paper-3 px-3 py-[5px] text-[13px] text-ink-2">
                    {t("xp.idleDays", { count: idleDays })}
                  </span>
                </div>
              </>
            ) : (
              <EmptyPanel
                title={t("xp.noExperience")}
                description={t("emptyHint")}
              />
            )}
          </Panel>

          {/* XP per member */}
          <Panel labelledBy="xp-members">
            <SectionHeading
              id="xp-members"
              title={t("xp.memberTitle")}
              meta={t("xp.windowMeta", { days: WINDOW_DAYS })}
            />
            <ul className="flex flex-col gap-4">
              {contributions.map((member) => (
                <li key={member.name}>
                  <div className="mb-2 flex items-baseline justify-between gap-4">
                    <span className="truncate font-semibold text-ink">
                      {member.name}
                    </span>
                    <span className="shrink-0 text-[13px] text-ink-2 [font-variant-numeric:tabular-nums]">
                      {formatXp(member.xp, locale)} ·{" "}
                      {percent(member.share, locale)}
                    </span>
                  </div>
                  <Meter
                    label={member.name}
                    fraction={
                      contributions[0]?.xp ? member.xp / contributions[0].xp : 0
                    }
                  />
                </li>
              ))}
            </ul>
          </Panel>

          {/* Level progression */}
          <Panel labelledBy="xp-levels">
            <SectionHeading
              id="xp-levels"
              title={t("xp.levelTitle")}
              meta={t("xp.levelMeta", {
                count: levelsGained,
                days: WINDOW_DAYS,
              })}
            />
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {progression.map((member) => (
                <li
                  key={member.name}
                  className="rounded-[20px] bg-paper-3 px-4 py-3.5"
                >
                  <div className="mb-3 flex items-center gap-3">
                    <VocationAvatar
                      vocation={member.vocation}
                      name={member.name}
                      photoUrl={photoByName.get(member.name)}
                      size={40}
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/character/${encodeURIComponent(member.name)}`}
                        className="flex min-h-11 items-center truncate rounded-full font-semibold text-ink transition-colors hover:text-brand-text focus-visible:outline-2 focus-visible:outline-brand sm:min-h-0"
                      >
                        <span className="truncate">{member.name}</span>
                      </Link>
                      <div className="truncate text-[12px] text-ink-2">
                        {member.vocation} · {member.world}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-[12px] text-ink-2">
                        {t("xp.level")}
                      </div>
                      <div
                        className="font-display text-[24px] font-semibold leading-none text-ink [font-variant-numeric:lining-nums]"
                        style={{
                          fontVariationSettings: "'SOFT' 100, 'opsz' 144",
                        }}
                      >
                        {formatCount(member.level, locale)}
                      </div>
                    </div>
                  </div>
                  <div className="mb-1.5 flex items-center justify-between text-[12px] text-ink-2">
                    <span>
                      {t("xp.levelRange", {
                        from: member.fromLevel,
                        to: member.level,
                        days: WINDOW_DAYS,
                      })}
                    </span>
                    <span className="font-medium text-ink">
                      {member.levelsGained >= 0 ? "+" : ""}
                      {member.levelsGained}
                    </span>
                  </div>
                  <Meter
                    label={t("xp.levelProgressLabel", { name: member.name })}
                    fraction={member.progress}
                    height={6}
                    trackColor="var(--paper-4)"
                  />
                </li>
              ))}
            </ul>
          </Panel>

          {/* Hunts */}
          <Panel labelledBy="xp-hunts">
            <SectionHeading
              id="xp-hunts"
              title={t("xp.huntsTitle")}
              meta={t("header.sessions", { count: totals.count })}
            />
            {hunts.length > 0 ? (
              <SoftTable minWidth={0}>
                <SoftTableHead>
                  <tr>
                    <SoftTableHeaderCell>
                      {t("xp.huntsColumns.hunt")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell className="hidden w-[160px] sm:table-cell">
                      {t("xp.huntsColumns.share")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell align="right">
                      {t("xp.huntsColumns.sessions")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell align="right">
                      {t("xp.huntsColumns.balancePerHour")}
                    </SoftTableHeaderCell>
                  </tr>
                </SoftTableHead>
                <SoftTableBody>
                  {hunts.map((hunt) => (
                    <SoftTableRow key={hunt.name}>
                      <SoftTableCell className="max-w-0 truncate font-medium">
                        {hunt.name}
                      </SoftTableCell>
                      <SoftTableCell className="hidden sm:table-cell">
                        <Meter
                          label={`${hunt.name} · ${percent(hunt.share, locale)}`}
                          fraction={hunt.share}
                          height={6}
                        />
                      </SoftTableCell>
                      <SoftTableCell align="right" className="text-ink-2">
                        {formatCount(hunt.sessions, locale)}
                      </SoftTableCell>
                      <SoftTableCell align="right" className="font-semibold">
                        {hunt.balancePerHour !== 0
                          ? formatGold(Math.round(hunt.balancePerHour), locale)
                          : "—"}
                      </SoftTableCell>
                    </SoftTableRow>
                  ))}
                </SoftTableBody>
              </SoftTable>
            ) : (
              <EmptyPanel
                title={t("xp.noSessions")}
                description={t("emptyHint")}
              />
            )}
          </Panel>
        </div>

        {/* Sidebar */}
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          {consistency.trackedDays > 0 ? (
            <Panel labelledBy="xp-consistency">
              <SectionHeading
                id="xp-consistency"
                title={t("xp.consistencyTitle")}
                meta={t("xp.consistencyMeta", {
                  active: consistency.activeDays,
                  total: consistency.trackedDays,
                })}
              />
              <div className="grid grid-cols-6 gap-1.5">
                {consistency.days.map((day, index) => (
                  <div
                    key={day.date}
                    title={formatDay(day.date, locale)}
                    className={cn(
                      "aspect-square rounded-[8px]",
                      !day.active
                        ? "bg-paper-3"
                        : index === lastDayIndex
                          ? "bg-brand"
                          : "bg-brand/55",
                    )}
                  />
                ))}
              </div>
              <dl className="mt-4 flex flex-col gap-1.5 text-[13px]">
                <div className="flex items-baseline justify-between gap-3 rounded-[14px] bg-paper-3 px-3.5 py-2.5">
                  <dt className="text-ink-2">{t("xp.currentStreak")}</dt>
                  <dd className="font-semibold text-ink">
                    {t("stats.days", { count: consistency.currentStreak })}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 px-3.5 py-2.5">
                  <dt className="text-ink-2">{t("xp.bestStreak")}</dt>
                  <dd className="font-semibold text-ink">
                    {t("stats.days", { count: consistency.bestStreak })}
                  </dd>
                </div>
              </dl>
            </Panel>
          ) : null}

          {worldRanking.length > 1 ? (
            <Panel labelledBy="xp-world">
              <SectionHeading
                id="xp-world"
                title={t("xp.worldTitle", { world })}
                meta={t("xp.worldMeta", { days: WINDOW_DAYS })}
              />
              <ol className="flex flex-col gap-1">
                {worldRanking.map((entry, index) => {
                  const isCurrent = entry.slug === party.slug;
                  return (
                    <li key={entry.slug}>
                      <Link
                        href={`/party/${entry.slug}`}
                        aria-current={isCurrent ? "page" : undefined}
                        className={cn(
                          "grid min-h-11 grid-cols-[28px_1fr_auto] items-center gap-2.5 rounded-[14px] px-3 py-2 transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-brand",
                          isCurrent
                            ? "bg-brand-tint"
                            : index % 2 === 0 && "bg-paper-3",
                        )}
                      >
                        <span
                          className={cn(
                            "text-[13px] font-medium",
                            isCurrent ? "text-brand-text" : "text-ink-2",
                          )}
                        >
                          {entry.rank}
                        </span>
                        <span
                          className={cn(
                            "truncate text-[14px]",
                            isCurrent ? "font-semibold text-ink" : "text-ink",
                          )}
                        >
                          {entry.name}
                        </span>
                        <span
                          className={cn(
                            "text-[13px] [font-variant-numeric:tabular-nums]",
                            isCurrent
                              ? "font-semibold text-brand-text"
                              : "text-ink-2",
                          )}
                        >
                          {formatXp(entry.xp, locale)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </Panel>
          ) : null}

          <Panel labelledBy="xp-about">
            <SectionHeading id="xp-about" title={t("drops.aboutTitle")} />
            <p className="text-[14px] leading-[1.6] text-ink-2">
              {t("about.xpDescription")}
            </p>
            <div className="mt-4 flex flex-col gap-1 text-[13px] text-ink-2">
              <span>
                {t("header.createdOn", {
                  date: formatDate(party.createdAt, locale),
                })}
              </span>
              {daily.length > 0 ? (
                <span>
                  {t("about.lastSync", {
                    date: formatDate(daily[daily.length - 1].date, locale),
                  })}
                </span>
              ) : null}
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
