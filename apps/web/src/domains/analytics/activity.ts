import type { PrismaClient } from "@tibiarise/database";
import { recordActiveDay } from "./active-day";
import type { ServerEventName, ServerEvents } from "./server-events";

type Track = <E extends ServerEventName>(
  who: string,
  event: E,
  properties: ServerEvents[E],
) => void;

type ActivityDependencies = {
  db: Pick<PrismaClient, "productActiveDay" | "companionDevice">;
  track: Track;
  now?: Date;
};

/** A Companion paired in the last week that sends its first event is "new". */
const FIRST_EVENT_WINDOW_HOURS = 7 * 24;

/**
 * Called after the Companion's real (non-import) events were accepted. Reports
 * the first batch of each UTC day, and the first day ever of a freshly paired
 * app. Older apps never produce a "first event": the table starts empty on the
 * day this ships, and their pairing date says they are not new.
 */
export async function reportCompanionActivity(
  { db, track, now = new Date() }: ActivityDependencies,
  input: {
    userId: string;
    deviceId: string;
    appVersion: string | null;
    eventTypes: string[];
  },
): Promise<void> {
  if (input.eventTypes.length === 0) return;
  const firstOfDay = await recordActiveDay(db, input.userId, "companion", now);
  if (!firstOfDay) return;

  track(input.userId, "companion_active_day", {
    surface: "companion",
    app_version: input.appVersion,
    events_count: input.eventTypes.length,
    event_types: [...new Set(input.eventTypes)].sort(),
  });

  const [days, device] = await Promise.all([
    db.productActiveDay.count({
      where: { userId: input.userId, surface: "companion" },
    }),
    db.companionDevice.findUnique({
      where: { id: input.deviceId },
      select: { createdAt: true },
    }),
  ]);
  if (days !== 1 || !device) return;
  const hours = (now.getTime() - device.createdAt.getTime()) / 3_600_000;
  if (hours > FIRST_EVENT_WINDOW_HOURS) return;
  track(input.userId, "companion_first_event", {
    surface: "companion",
    app_version: input.appVersion,
    hours_since_pairing: Math.round(hours),
  });
}

/** Called when OBS loads a saved overlay; reports the first load of the day. */
export async function reportOverlayActivity(
  {
    db,
    track,
    now = new Date(),
  }: { db: Pick<PrismaClient, "productActiveDay">; track: Track; now?: Date },
  input: { userId: string; alertsEnabled: boolean },
): Promise<void> {
  if (!(await recordActiveDay(db, input.userId, "overlay", now))) return;
  track(input.userId, "overlay_active_day", {
    surface: "overlay",
    alerts_enabled: input.alertsEnabled,
  });
}
