"use client";

import { type FeedFilter, groupFeedBySave } from "@tibiarise/shared";
import { SegmentedControl } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { CharacterAvatar } from "@/components/social/character-avatar";
import { FollowButton } from "@/components/social/follow-button";
import { EventText } from "@/components/social/social-block";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { type AppLocale, formatCompact, formatNumber } from "@/lib/format";
import type { FeedData } from "@/services/social/types";

const CARD = "rounded-[28px] bg-paper-2 p-6 shadow-[var(--shadow)]";

export function FollowingFeedView({
  feed,
  activeName,
  actor,
}: {
  feed: FeedData;
  activeName: string | null;
  actor: {
    signedIn: boolean;
    active: { id: string; name: string } | null;
    characters: { id: string; name: string }[];
  };
}) {
  const t = useTranslations("Social.feed");
  const locale = useLocale() as AppLocale;
  const [filter, setFilter] = useState<FeedFilter>("all");
  const groups = useMemo(
    () => groupFeedBySave(feed.events, filter),
    [feed.events, filter],
  );
  const latest = groups[0]?.dateKey;
  const saveDay = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 pt-2 sm:px-8">
      <div className="px-1">
        <h1 className="text-[clamp(30px,5vw,40px)] font-semibold leading-[1.1] text-ink">
          {t("title")}
        </h1>
        {activeName && (
          <p className="mt-1 text-ink-3">
            {t("subtitle", { name: activeName, count: feed.followingCount })}
          </p>
        )}
      </div>

      {!activeName ? (
        <p className={`${CARD} text-ink-3`}>{t("noCharacter")}</p>
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
            <SegmentedControl<FeedFilter>
              aria-label={t("filterLabel")}
              value={filter}
              onValueChange={(value) => {
                setFilter(value);
                track("social_feed_filtered", { filter: value });
              }}
              options={[
                { value: "all", label: t("filters.all") },
                { value: "level", label: t("filters.level") },
                { value: "record", label: t("filters.record") },
                { value: "achievement", label: t("filters.achievement") },
              ]}
            />
            {groups.length === 0 && (
              <p className={`${CARD} text-[14px] text-ink-3`}>
                {feed.followingCount === 0 ? t("emptyNoFollows") : t("empty")}
              </p>
            )}
            {groups.map((group) => (
              <section key={group.dateKey} className={CARD}>
                <h2 className="mb-3 text-[13px] font-medium text-ink-3">
                  {t(group.dateKey === latest ? "saveLatest" : "saveEarlier", {
                    day: saveDay.format(new Date(`${group.dateKey}T00:00:00Z`)),
                  })}
                </h2>
                <ul className="flex flex-col gap-1">
                  {group.events.map((event) => {
                    const person = feed.people[event.characterName];
                    return (
                      <li
                        key={`${event.type}-${event.characterName}-${event.dateKey}-${event.value}`}
                        className="flex items-center gap-3 rounded-[16px] p-2 odd:bg-paper-3"
                      >
                        <CharacterAvatar
                          character={{
                            name: event.characterName,
                            vocation: person?.vocation ?? null,
                            tier: person?.tier ?? "none",
                            avatarUrl: null,
                          }}
                          size={44}
                        />
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/character/${encodeURIComponent(event.characterName)}`}
                            className="block truncate text-[14px] text-ink hover:underline"
                          >
                            <span className="font-medium">
                              {event.characterName}
                            </span>
                          </Link>
                          <span className="block text-[13px] text-ink-2">
                            <EventText event={event} />
                          </span>
                          {event.xpGained !== undefined && (
                            <span className="block text-[12px] text-ink-3">
                              {t("xp", {
                                xp: formatCompact(event.xpGained, locale),
                              })}
                            </span>
                          )}
                        </div>
                        {event.type !== "achievement" && (
                          <span className="rounded-full bg-paper-4 px-3 py-1 text-[13px] text-ink">
                            {event.type === "level"
                              ? formatNumber(Number(event.value), locale)
                              : formatCompact(Number(event.value), locale)}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          <aside className="flex min-w-[280px] flex-1 flex-col gap-4">
            {feed.yesterday && feed.yesterday.rows.length > 0 && (
              <section className={CARD}>
                <h2 className="text-[15px] font-medium text-ink">
                  {t("topTitle")}
                </h2>
                <p className="mb-3 text-[13px] text-ink-3">{t("topNote")}</p>
                <ol className="flex flex-col gap-1">
                  {feed.yesterday.rows.map((row, index) => (
                    <li
                      key={row.name}
                      className={`flex items-center gap-3 rounded-[16px] p-2 ${row.you ? "bg-paper-3 font-semibold" : ""}`}
                    >
                      <span className="w-4 text-[13px] text-ink-3">
                        {index + 1}
                      </span>
                      <CharacterAvatar
                        character={{
                          name: row.name,
                          vocation: row.vocation,
                          tier: row.tier,
                          avatarUrl: null,
                        }}
                        size={32}
                      />
                      <span className="min-w-0 flex-1 truncate text-[14px] text-ink">
                        {row.you ? t("you", { name: row.name }) : row.name}
                      </span>
                      <span className="text-[13px] text-ink-2">
                        {formatCompact(row.xp, locale)}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {feed.suggestions.length > 0 && (
              <section className={CARD}>
                <h2 className="text-[15px] font-medium text-ink">
                  {t("suggestTitle")}
                </h2>
                <p className="mb-3 text-[13px] text-ink-3">
                  {t("suggestNote")}
                </p>
                <ul className="flex flex-col gap-1">
                  {feed.suggestions.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 p-2">
                      <CharacterAvatar character={s} size={40} />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/character/${encodeURIComponent(s.name)}`}
                          className="block truncate text-[14px] font-medium text-ink hover:underline"
                        >
                          {s.name}
                        </Link>
                        <span className="block truncate text-[12px] text-ink-3">
                          {t("suggestSub", {
                            vocation: s.vocation ?? "",
                            world: s.world,
                            level: formatNumber(s.level, locale),
                          })}
                        </span>
                      </div>
                      <FollowButton
                        name={s.name}
                        verified={s.verified}
                        following={false}
                        isOwnCharacter={false}
                        actor={actor}
                        source="suggestions"
                        className="h-9 min-w-[88px] px-4 text-[13px]"
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
