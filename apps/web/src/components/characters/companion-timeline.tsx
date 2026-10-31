"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { FaiscaNote } from "@/components/pet/faisca-note";
import {
  groupTimelineByDay,
  TIMELINE_FILTERS,
  type TimelineEvent,
  type TimelineFilter,
  type TimelinePage,
} from "@/domains/companion/timeline";
import { cn } from "@/lib/utils";
import { useGetCharacterData } from "@/queries/character-data.queries";

const ICONS: Record<string, string> = {
  LEVEL_UP: "M12 19V5 M6 11l6-6 6 6",
  SKILL_UP: "M7 21l7.5-11.5 M15.5 10a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z",
  ACHIEVEMENT:
    "M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0V4z M17 5h3v2a3 3 0 0 1-3 3 M7 5H4v2a3 3 0 0 0 3 3",
  BESTIARY_UNLOCKED: "M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z M8 7h7",
  BESTIARY_COMPLETED:
    "M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z M8 9l2 2 4-4",
  BOSS_DEFEATED:
    "M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8 9.5 8z",
  TREASURE_FOUND: "M4 9h16v10H4z M4 9l2-4h12l2 4 M12 9v10",
  DEATH_PVE:
    "M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3z M10 11h.01 M14 11h.01",
  DEATH_PVP:
    "M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3z M10 11h.01 M14 11h.01",
};

/** Types whose name the companion tries to read from the screenshot. */
const NAMED_TYPES = new Set<string>([
  "ACHIEVEMENT",
  "BESTIARY_UNLOCKED",
  "BESTIARY_COMPLETED",
]);

function tone(type: TimelineEvent["type"]): string {
  if (type === "ACHIEVEMENT") return "bg-gold-tint text-gold-text";
  if (type === "LEVEL_UP") return "bg-brand-tint text-brand-text";
  if (type === "SKILL_UP") return "bg-[var(--voc-tint)] text-[var(--voc-text)]";
  return "bg-paper-4 text-ink";
}

/**
 * What the companion app saw in game, newest first. Stays hidden until the
 * character has at least one public event.
 */
export function CompanionTimeline() {
  const t = useTranslations("CharacterPage.timeline");
  const tTypes = useTranslations("CompanionEvents.types");
  const format = useFormatter();
  const { data: profile } = useGetCharacterData();
  const name = profile?.character.name ?? "";
  const [filter, setFilter] = useState<TimelineFilter>("all");

  const query = useInfiniteQuery({
    queryKey: ["character-timeline", name, filter],
    enabled: Boolean(name),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<TimelinePage> => {
      const search = new URLSearchParams({ filter });
      if (pageParam) search.set("cursor", pageParam);
      const response = await fetch(
        `/api/character/${encodeURIComponent(name)}/timeline?${search}`,
      );
      if (!response.ok) return { events: [], nextCursor: null };
      return response.json();
    },
    getNextPageParam: (last) => last.nextCursor,
  });

  const events = query.data?.pages.flatMap((page) => page.events) ?? [];
  if (filter === "all" && query.isSuccess && events.length === 0) return null;
  if (!query.data) return null;

  // next-intl formats in the server's time zone (UTC) unless told otherwise,
  // so use the viewer's: the events load on the client, after mount.
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const days = groupTimelineByDay(events, timeZone);

  return (
    <section
      aria-labelledby="timeline-title"
      data-reveal=""
      className="flex flex-col gap-[18px] rounded-[32px] bg-paper-2 p-7 shadow-[var(--shadow)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="timeline-title"
            className="font-display text-[32px] font-semibold tracking-[-0.02em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("title")}
          </h2>
          <p className="mt-0.5 text-[14px] text-ink-3">{t("subtitle")}</p>
        </div>
        <div
          role="group"
          aria-label={t("filterLabel")}
          className="flex flex-wrap gap-0.5 rounded-full bg-paper-3 p-1"
        >
          {(Object.keys(TIMELINE_FILTERS) as TimelineFilter[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "h-11 cursor-pointer rounded-full px-3.5 text-[13px] transition-colors sm:h-[34px]",
                filter === value
                  ? "bg-paper-2 font-medium text-ink"
                  : "text-ink-3 hover:text-ink",
              )}
            >
              {t(`filters.${value}`)}
            </button>
          ))}
        </div>
      </div>

      {events.length === 0 && (
        <div>
          <p className="text-[14px] text-ink-3">{t("emptyFilter")}</p>
          <FaiscaNote kind="timeline" />
        </div>
      )}

      {days.map((day) => (
        <div key={day.day} className="flex flex-col gap-2">
          <h3 className="text-[13px] font-medium text-ink-3">
            {format.dateTime(new Date(day.events[0].occurredAt), {
              weekday: "long",
              day: "numeric",
              month: "short",
              timeZone,
            })}
          </h3>
          {day.events.map((event) => (
            <div
              key={event.id}
              className="flex items-center gap-4 rounded-[22px] bg-paper-3 py-3 pl-3 pr-4"
            >
              <span
                className={cn(
                  "flex size-11 flex-none items-center justify-center rounded-[14px]",
                  tone(event.type),
                )}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={ICONS[event.type]} />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">
                  {event.name ?? tTypes(event.type)}
                </span>
                {(event.name || NAMED_TYPES.has(event.type)) && (
                  <span className="block text-[13px] text-ink-3">
                    {event.name ? tTypes(event.type) : t("noName")}
                  </span>
                )}
              </span>
              <time
                dateTime={event.occurredAt}
                className="text-[13px] tabular-nums text-ink-3"
              >
                {format.dateTime(new Date(event.occurredAt), {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone,
                })}
              </time>
            </div>
          ))}
        </div>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-[12px] text-ink-3">{t("source")}</span>
        {query.hasNextPage && (
          <button
            type="button"
            onClick={() => void query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
            className="h-11 cursor-pointer rounded-full bg-paper-3 px-[18px] text-[14px] text-ink hover:bg-paper-4 disabled:opacity-50 sm:h-10"
          >
            {t("more")}
          </button>
        )}
      </div>
    </section>
  );
}
