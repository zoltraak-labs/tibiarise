import type { CharacterEventType } from "@prisma/client";

export const TIMELINE_PAGE_SIZE = 20;

/** The filter pills on the profile and the event types each one shows. */
export const TIMELINE_FILTERS = {
  all: null,
  achievements: ["ACHIEVEMENT"],
  bestiary: ["BESTIARY_UNLOCKED", "BESTIARY_COMPLETED"],
  bosses: ["BOSS_DEFEATED"],
  progress: ["LEVEL_UP", "SKILL_UP"],
} as const satisfies Record<string, readonly CharacterEventType[] | null>;

export type TimelineFilter = keyof typeof TIMELINE_FILTERS;

export interface TimelineEvent {
  id: string;
  type: CharacterEventType;
  name: string | null;
  occurredAt: string;
}

export interface TimelinePage {
  events: TimelineEvent[];
  /** Pass back as `cursor` for the next page; null on the last page. */
  nextCursor: string | null;
}

export function isTimelineFilter(value: string): value is TimelineFilter {
  return Object.hasOwn(TIMELINE_FILTERS, value);
}

/** Groups events by calendar day in the viewer's time zone, keeping order. */
export function groupTimelineByDay<T extends { occurredAt: string }>(
  events: T[],
  timeZone?: string,
): { day: string; events: T[] }[] {
  const dayOf = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const groups: { day: string; events: T[] }[] = [];
  for (const event of events) {
    const day = dayOf.format(new Date(event.occurredAt));
    const last = groups[groups.length - 1];
    if (last?.day === day) last.events.push(event);
    else groups.push({ day, events: [event] });
  }
  return groups;
}
