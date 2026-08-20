"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  bossRanking,
  bossTimeline,
  mostRepeatedDrop,
  sessionTotals,
  uniqueDrops,
} from "@/domains/public-party";
import { cn } from "@/lib/utils";
import type { PublicPartyData } from "@/services/party/get-public-party";
import { DropItem } from "./drop-item";
import {
  formatDate,
  formatDateTime,
  formatDuration,
  formatShort,
  formatSigned,
} from "./format";
import { PartyHeader } from "./party-header";
import {
  EmptyPanel,
  HeroCard,
  HeroGrid,
  Panel,
  SectionHeading,
  StatCard,
} from "./primitives";

export function PublicPartyBossView({ data }: { data: PublicPartyData }) {
  const t = useTranslations("PublicParty");
  const locale = useLocale();
  const { party, recentSessions, recentDrops, lootSplit } = data;

  const metrics = useMemo(() => {
    const totals = sessionTotals(recentSessions);
    const drops = uniqueDrops(recentDrops);
    const topBoss = bossRanking(recentSessions, recentDrops)[0] ?? null;

    return {
      totals,
      drops,
      ranking: bossRanking(recentSessions, recentDrops),
      timeline: bossTimeline(recentSessions, recentDrops),
      topBoss,
      repeated: mostRepeatedDrop(recentDrops),
    };
  }, [recentSessions, recentDrops]);

  const { totals, drops, ranking, timeline, topBoss, repeated } = metrics;
  const world = party.members[0]?.character.world ?? "—";
  const bossCount = ranking.length;

  return (
    <div className="max-w-[1120px] mx-auto px-6 pb-16">
      <PartyHeader
        name={party.name}
        kindLabel={t("kind.boss")}
        world={world}
        slug={party.slug}
        createdLabel={t("header.createdOn", {
          date: formatDate(party.createdAt, locale),
        })}
        description={party.description}
        memberNames={party.members.map((member) => member.character.name)}
        meta={`${t("header.members", { count: party.members.length })} · ${t(
          "boss.bossesTracked",
          { count: bossCount },
        )}`}
      />

      <HeroGrid>
        <HeroCard
          label={t("boss.killsRecorded")}
          value={String(totals.count)}
          footnote={t("boss.killsFootnote", { count: bossCount })}
        />
        <StatCard
          label={t("boss.rareDrops")}
          value={String(recentDrops.length)}
        />
        <StatCard
          label={t("boss.lootSplit")}
          value={totals.balance !== 0 ? formatShort(totals.balance) : "—"}
        />
        <StatCard
          label={t("boss.mostKilled")}
          value={topBoss?.name ?? "—"}
          detail={
            topBoss ? t("boss.killsCount", { count: topBoss.kills }) : undefined
          }
        />
      </HeroGrid>

      <div className="grid gap-7 items-start grid-cols-1 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-8 min-w-0">
          {/* ── Boss ranking ── */}
          <section>
            <SectionHeading
              title={t("boss.rankingTitle")}
              meta={t("boss.byKills")}
            />
            {ranking.length > 0 ? (
              <div className="border border-border rounded-md overflow-hidden bg-paper-2">
                <div className="grid grid-cols-[26px_1fr_60px] sm:grid-cols-[30px_1fr_74px_104px_68px] gap-3 items-center px-4 py-[11px] border-b border-border font-mono text-[11px] tracking-[0.09em] uppercase text-ink-3">
                  <div>#</div>
                  <div>{t("boss.columns.boss")}</div>
                  <div className="text-right">{t("boss.columns.kills")}</div>
                  <div className="text-right hidden sm:block">
                    {t("boss.columns.lastKill")}
                  </div>
                  <div className="text-right hidden sm:block">
                    {t("boss.columns.drops")}
                  </div>
                </div>
                {ranking.map((boss, index) => (
                  <div
                    key={boss.name}
                    className={cn(
                      "grid grid-cols-[26px_1fr_60px] sm:grid-cols-[30px_1fr_74px_104px_68px] gap-3 items-center px-4 py-3.5",
                      index < ranking.length - 1 && "border-b border-border",
                    )}
                  >
                    <div className="font-mono text-[12px] text-ink-4">
                      {index + 1}
                    </div>
                    <div className="text-sm font-medium text-ink truncate">
                      {boss.name}
                    </div>
                    <div className="font-mono text-[13px] font-medium text-right text-ink">
                      {boss.kills}
                    </div>
                    <div className="font-mono text-[12px] text-right text-ink-3 hidden sm:block">
                      {formatDate(boss.lastKill, locale)}
                    </div>
                    <div className="font-mono text-[12px] text-right text-ink-2 hidden sm:block">
                      {boss.drops}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyPanel>{t("boss.noKills")}</EmptyPanel>
            )}
          </section>

          {/* ── Kill log ── */}
          <section>
            <SectionHeading
              title={t("boss.logTitle")}
              meta={t("boss.logMeta", {
                count: Math.min(recentSessions.length, 6),
              })}
            />
            {recentSessions.length > 0 ? (
              <div className="border border-border rounded-md overflow-hidden bg-paper-2">
                <div className="grid grid-cols-[1fr_90px_54px] sm:grid-cols-[1fr_120px_70px_62px_92px] gap-3 items-center px-4 py-[11px] border-b border-border font-mono text-[11px] tracking-[0.09em] uppercase text-ink-3">
                  <div>{t("boss.columns.boss")}</div>
                  <div className="hidden sm:block">
                    {t("boss.columns.date")}
                  </div>
                  <div className="text-right">{t("boss.columns.duration")}</div>
                  <div className="text-right hidden sm:block">
                    {t("boss.columns.party")}
                  </div>
                  <div className="text-right">{t("boss.columns.balance")}</div>
                </div>
                {recentSessions.slice(0, 6).map((session, index, arr) => {
                  const balance = Number(session.balance);
                  return (
                    <div
                      key={`${session.huntName}-${session.huntDate}`}
                      className={cn(
                        "grid grid-cols-[1fr_90px_54px] sm:grid-cols-[1fr_120px_70px_62px_92px] gap-3 items-center px-4 py-[13px]",
                        index < arr.length - 1 && "border-b border-border",
                      )}
                    >
                      <div className="text-sm font-medium text-ink truncate">
                        {session.huntName}
                      </div>
                      <div className="font-mono text-[12px] text-ink-3 hidden sm:block">
                        {formatDateTime(session.huntDate, locale)}
                      </div>
                      <div className="font-mono text-[12px] text-right text-ink-2">
                        {session.duration
                          ? formatDuration(session.duration)
                          : "—"}
                      </div>
                      <div className="font-mono text-[12px] text-right text-ink-3 hidden sm:block">
                        {session.participants ?? "—"}
                        {session.participants ? `/${party.members.length}` : ""}
                      </div>
                      <div
                        className={cn(
                          "font-mono text-[13px] font-medium text-right",
                          balance < 0 ? "text-terra-text" : "text-ink",
                        )}
                      >
                        {formatSigned(balance)}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyPanel>{t("boss.noKills")}</EmptyPanel>
            )}
          </section>

          {/* ── Timeline ── */}
          {timeline.length > 0 ? (
            <section>
              <SectionHeading
                title={t("boss.timelineTitle")}
                meta={t("boss.timelineMeta")}
              />
              <div className="flex flex-col gap-3.5">
                {timeline.map((event, index) => (
                  <div
                    key={`${event.type}-${event.date}-${index}`}
                    className="flex gap-3.5 items-start"
                  >
                    {event.type === "drop" ? (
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
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-ink flex-shrink-0 mt-0.5 flex items-center justify-center">
                        <div className="w-1.5 h-1.5 rounded-full bg-paper" />
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="font-mono text-[11px] text-ink-4 mb-1.5">
                        {formatDateTime(event.date, locale)}
                      </div>
                      <div className="bg-paper-2 border border-border rounded-sm px-3.5 py-[11px]">
                        {event.type === "drop" ? (
                          <>
                            <div className="text-sm text-ink">
                              {t.rich("timeline.dropped", {
                                item: event.itemName,
                                highlight: (chunks) => (
                                  <span className="font-medium">{chunks}</span>
                                ),
                              })}
                            </div>
                            {event.source ? (
                              <div className="font-mono text-[12px] text-ink-3 mt-[3px]">
                                {t("timeline.source", { source: event.source })}
                              </div>
                            ) : null}
                          </>
                        ) : (
                          <div className="text-sm text-ink">
                            {t.rich("boss.milestone", {
                              count: event.kills,
                              highlight: (chunks) => (
                                <span className="font-medium">{chunks}</span>
                              ),
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        {/* ── Sidebar ── */}
        <div className="flex flex-col gap-6">
          <section>
            <SectionHeading
              title={t("drops.title")}
              meta={String(recentDrops.length)}
            />
            {drops.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {drops.map((drop) => (
                  <DropItem key={drop.itemName} drop={drop} />
                ))}
              </div>
            ) : (
              <EmptyPanel>{t("drops.noDrops")}</EmptyPanel>
            )}
          </section>

          {lootSplit.length > 0 ? (
            <Panel>
              <div className="text-sm font-medium text-ink mb-1">
                {t("boss.lootSplitTitle")}
              </div>
              <div className="font-mono text-[11px] text-ink-3 mb-4">
                {t("boss.lootSplitMeta", { count: totals.count })}
              </div>
              <div className="text-[28px] font-medium tracking-[-0.03em] leading-none text-sage">
                {formatSigned(
                  lootSplit.reduce((sum, member) => sum + member.balance, 0),
                )}
              </div>
              <div className="h-px bg-border mt-4 mb-3.5" />
              <div className="flex flex-col gap-2.5">
                {lootSplit.slice(0, 6).map((member) => (
                  <div
                    key={member.name}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-[13px] text-ink-2 truncate">
                      {member.name}
                    </span>
                    <span className="font-mono text-[12px] font-medium text-ink flex-shrink-0">
                      {formatShort(member.balance)}
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          ) : null}

          <Panel>
            <div className="text-sm font-medium text-ink mb-2.5">
              {t("drops.aboutTitle")}
            </div>
            <div className="font-mono text-[12px] leading-[1.65] text-ink-3">
              {t("about.bossDescription")}
            </div>
            <div className="h-px bg-border mt-3.5 mb-3" />
            <div className="font-mono text-[11px] text-ink-4">
              {t("header.createdOn", {
                date: formatDate(party.createdAt, locale),
              })}
            </div>
            {recentSessions.length > 0 ? (
              <div className="font-mono text-[11px] text-ink-3 mt-1">
                {t("about.lastSync", {
                  date: formatDateTime(recentSessions[0].huntDate, locale),
                })}
              </div>
            ) : null}
            {repeated ? (
              <div className="font-mono text-[11px] text-ink-3 mt-1">
                {t("boss.mostRepeated", {
                  item: repeated.itemName,
                  count: repeated.count,
                })}
              </div>
            ) : null}
          </Panel>
        </div>
      </div>
    </div>
  );
}
