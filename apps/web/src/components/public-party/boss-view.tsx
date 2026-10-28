"use client";

import {
  SoftTable,
  SoftTableBody,
  SoftTableCell,
  SoftTableHead,
  SoftTableHeaderCell,
  SoftTableRow,
  Sparkle,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  bossRanking,
  bossTimeline,
  mostRepeatedDrop,
  sessionTotals,
  uniqueDrops,
} from "@/domains/public-party";
import type { AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PublicPartyData } from "@/services/party/get-public-party";
import { DropItem } from "./drop-item";
import {
  formatCount,
  formatDate,
  formatDateTime,
  formatDuration,
  formatGold,
  formatGoldSigned,
  splitUnit,
} from "./format";
import { PartyHeader } from "./party-header";
import { EmptyPanel, Kpi, KpiGrid, Panel, SectionHeading } from "./primitives";

export function PublicPartyBossView({ data }: { data: PublicPartyData }) {
  const t = useTranslations("PublicParty");
  const locale = useLocale() as AppLocale;
  const { party, recentSessions, recentDrops, lootSplit } = data;

  const metrics = useMemo(() => {
    const totals = sessionTotals(recentSessions);
    const drops = uniqueDrops(recentDrops);
    const ranking = bossRanking(recentSessions, recentDrops);

    return {
      totals,
      drops,
      ranking,
      timeline: bossTimeline(recentSessions, recentDrops),
      topBoss: ranking[0] ?? null,
      repeated: mostRepeatedDrop(recentDrops),
    };
  }, [recentSessions, recentDrops]);

  const { totals, drops, ranking, timeline, topBoss, repeated } = metrics;
  const world = party.members[0]?.character.world ?? "—";
  const bossCount = ranking.length;
  const balanceParts = splitUnit(formatGold(totals.balance, locale));
  const splitTotal = lootSplit.reduce((sum, member) => sum + member.balance, 0);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <PartyHeader
        name={party.name}
        kindLabel={t("kind.boss")}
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
          "boss.bossesTracked",
          { count: bossCount },
        )}`}
      />

      <KpiGrid label={t("summaryLabel")}>
        <Kpi
          label={t("boss.killsRecorded")}
          value={formatCount(totals.count, locale)}
          note={t("boss.killsFootnote", { count: bossCount })}
          accent
        />
        <Kpi
          label={t("boss.rareDrops")}
          value={formatCount(recentDrops.length, locale)}
        />
        <Kpi
          label={t("boss.lootSplit")}
          value={totals.balance !== 0 ? balanceParts.value : "—"}
          unit={balanceParts.unit}
          detail={formatCount(totals.balance, locale)}
        />
        <Kpi
          label={t("boss.mostKilled")}
          value={topBoss?.name ?? "—"}
          note={
            topBoss ? t("boss.killsCount", { count: topBoss.kills }) : undefined
          }
        />
      </KpiGrid>

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          {/* Boss ranking */}
          <Panel labelledBy="boss-ranking">
            <SectionHeading
              id="boss-ranking"
              title={t("boss.rankingTitle")}
              meta={t("boss.byKills")}
            />
            {ranking.length > 0 ? (
              <SoftTable minWidth={0}>
                <SoftTableHead>
                  <tr>
                    <SoftTableHeaderCell className="w-10">
                      <span className="sr-only">{t("boss.columns.rank")}</span>
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell>
                      {t("boss.columns.boss")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell align="right">
                      {t("boss.columns.kills")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell
                      align="right"
                      className="hidden sm:table-cell"
                    >
                      {t("boss.columns.lastKill")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell
                      align="right"
                      className="hidden sm:table-cell"
                    >
                      {t("boss.columns.drops")}
                    </SoftTableHeaderCell>
                  </tr>
                </SoftTableHead>
                <SoftTableBody>
                  {ranking.map((boss, index) => (
                    <SoftTableRow key={boss.name}>
                      <SoftTableCell>
                        <span
                          className={cn(
                            "flex size-7 items-center justify-center rounded-full text-[12px] font-semibold",
                            index === 0
                              ? "bg-gold-tint text-gold-text"
                              : "text-ink-2",
                          )}
                        >
                          {index + 1}
                        </span>
                      </SoftTableCell>
                      <SoftTableCell className="max-w-0 truncate font-medium">
                        {boss.name}
                      </SoftTableCell>
                      <SoftTableCell align="right" className="font-semibold">
                        {formatCount(boss.kills, locale)}
                      </SoftTableCell>
                      <SoftTableCell
                        align="right"
                        className="hidden text-ink-2 sm:table-cell"
                      >
                        {formatDate(boss.lastKill, locale)}
                      </SoftTableCell>
                      <SoftTableCell
                        align="right"
                        className="hidden text-ink-2 sm:table-cell"
                      >
                        {formatCount(boss.drops, locale)}
                      </SoftTableCell>
                    </SoftTableRow>
                  ))}
                </SoftTableBody>
              </SoftTable>
            ) : (
              <EmptyPanel
                title={t("boss.noKills")}
                description={t("emptyHint")}
              />
            )}
          </Panel>

          {/* Kill log */}
          <Panel labelledBy="boss-log">
            <SectionHeading
              id="boss-log"
              title={t("boss.logTitle")}
              meta={t("boss.logMeta", {
                count: Math.min(recentSessions.length, 6),
              })}
            />
            {recentSessions.length > 0 ? (
              <SoftTable minWidth={0}>
                <SoftTableHead>
                  <tr>
                    <SoftTableHeaderCell>
                      {t("boss.columns.boss")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell className="hidden sm:table-cell">
                      {t("boss.columns.date")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell align="right">
                      {t("boss.columns.duration")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell
                      align="right"
                      className="hidden sm:table-cell"
                    >
                      {t("boss.columns.party")}
                    </SoftTableHeaderCell>
                    <SoftTableHeaderCell align="right">
                      {t("boss.columns.balance")}
                    </SoftTableHeaderCell>
                  </tr>
                </SoftTableHead>
                <SoftTableBody>
                  {recentSessions.slice(0, 6).map((session) => {
                    const balance = Number(session.balance);
                    return (
                      <SoftTableRow
                        key={`${session.huntName}-${session.huntDate}`}
                      >
                        <SoftTableCell className="max-w-0 truncate font-medium">
                          {session.huntName}
                        </SoftTableCell>
                        <SoftTableCell className="hidden text-ink-2 sm:table-cell">
                          {formatDateTime(session.huntDate, locale)}
                        </SoftTableCell>
                        <SoftTableCell align="right" className="text-ink-2">
                          {session.duration
                            ? formatDuration(session.duration)
                            : "—"}
                        </SoftTableCell>
                        <SoftTableCell
                          align="right"
                          className="hidden text-ink-2 sm:table-cell"
                        >
                          {session.participants ?? "—"}
                          {session.participants
                            ? `/${party.members.length}`
                            : ""}
                        </SoftTableCell>
                        <SoftTableCell
                          align="right"
                          className={cn(
                            "whitespace-nowrap font-semibold",
                            balance < 0 ? "text-danger" : "text-brand-text",
                          )}
                        >
                          {formatGoldSigned(balance, locale)}
                        </SoftTableCell>
                      </SoftTableRow>
                    );
                  })}
                </SoftTableBody>
              </SoftTable>
            ) : (
              <EmptyPanel
                title={t("boss.noKills")}
                description={t("emptyHint")}
              />
            )}
          </Panel>

          {/* Timeline */}
          {timeline.length > 0 ? (
            <Panel labelledBy="boss-timeline">
              <SectionHeading
                id="boss-timeline"
                title={t("boss.timelineTitle")}
                meta={t("boss.timelineMeta")}
              />
              <ol className="flex flex-col gap-3">
                {timeline.map((event, index) => (
                  <li
                    key={`${event.type}-${event.date}-${index}`}
                    className="flex items-start gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1 flex size-8 shrink-0 items-center justify-center rounded-full",
                        event.type === "drop"
                          ? "bg-gold-tint text-gold-text"
                          : "bg-brand-tint text-brand-text",
                      )}
                    >
                      {event.type === "drop" ? (
                        <Sparkle size={12} />
                      ) : (
                        <span className="size-2 rounded-full bg-current" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 rounded-[18px] bg-paper-3 px-4 py-3">
                      <div className="mb-0.5 text-[12px] text-ink-2">
                        {formatDateTime(event.date, locale)}
                      </div>
                      {event.type === "drop" ? (
                        <>
                          <div className="text-[14px] text-ink">
                            {t.rich("timeline.dropped", {
                              item: event.itemName,
                              highlight: (chunks) => (
                                <span className="font-semibold">{chunks}</span>
                              ),
                            })}
                          </div>
                          {event.source ? (
                            <div className="mt-0.5 text-[13px] text-ink-2">
                              {t("timeline.source", { source: event.source })}
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <div className="text-[14px] text-ink">
                          {t.rich("boss.milestone", {
                            count: event.kills,
                            highlight: (chunks) => (
                              <span className="font-semibold">{chunks}</span>
                            ),
                          })}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </Panel>
          ) : null}
        </div>

        {/* Sidebar */}
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <Panel labelledBy="boss-drops">
            <SectionHeading
              id="boss-drops"
              title={t("drops.title")}
              meta={formatCount(recentDrops.length, locale)}
            />
            {drops.length > 0 ? (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
                {drops.map((drop) => (
                  <li key={drop.itemName}>
                    <DropItem drop={drop} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyPanel
                title={t("drops.noDrops")}
                description={t("emptyHint")}
              />
            )}
          </Panel>

          {lootSplit.length > 0 ? (
            <Panel labelledBy="boss-split">
              <SectionHeading
                id="boss-split"
                title={t("boss.lootSplitTitle")}
                meta={t("boss.lootSplitMeta", { count: totals.count })}
              />
              <div
                className={cn(
                  "font-display text-[34px] font-semibold leading-none tracking-[-0.015em] [font-variant-numeric:lining-nums]",
                  splitTotal < 0 ? "text-danger" : "text-brand-text",
                )}
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {formatGoldSigned(splitTotal, locale)}
              </div>
              <ul className="mt-4 flex flex-col gap-1">
                {lootSplit.slice(0, 6).map((member, index) => (
                  <li
                    key={member.name}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-[14px] px-3.5 py-2.5",
                      index % 2 === 0 && "bg-paper-3",
                    )}
                  >
                    <span className="truncate text-[14px] text-ink">
                      {member.name}
                    </span>
                    <span className="shrink-0 text-[13px] font-semibold text-ink [font-variant-numeric:tabular-nums]">
                      {formatGold(member.balance, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel labelledBy="boss-about">
            <SectionHeading id="boss-about" title={t("drops.aboutTitle")} />
            <p className="text-[14px] leading-[1.6] text-ink-2">
              {t("about.bossDescription")}
            </p>
            <div className="mt-4 flex flex-col gap-1 text-[13px] text-ink-2">
              <span>
                {t("header.createdOn", {
                  date: formatDate(party.createdAt, locale),
                })}
              </span>
              {recentSessions.length > 0 ? (
                <span>
                  {t("about.lastSync", {
                    date: formatDateTime(recentSessions[0].huntDate, locale),
                  })}
                </span>
              ) : null}
              {repeated ? (
                <span>
                  {t("boss.mostRepeated", {
                    item: repeated.itemName,
                    count: repeated.count,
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
