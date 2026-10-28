import type { CharacterEventType } from "@prisma/client";

/** Events that arrive later than this (from the offline queue) are not alerted. */
export const MAX_ALERT_DELAY_MS = 5 * 60 * 1000;

export interface AlertCandidate {
  id: string;
  type: CharacterEventType;
  name: string | null;
  occurredAt: Date;
  receivedAt: Date;
  backfill: boolean;
}

export interface AlertSettings {
  alertsEnabled: boolean;
  alertTypes: CharacterEventType[];
}

/**
 * Which stored events become a live alert on the stream: the owner's chosen
 * types, never imported history, and only events that reached the server
 * close to when they happened. Oldest first, so the overlay shows them in
 * the order they happened.
 */
export function selectAlerts(
  events: AlertCandidate[],
  settings: AlertSettings,
): AlertCandidate[] {
  if (!settings.alertsEnabled) return [];
  return events
    .filter(
      (event) =>
        !event.backfill &&
        settings.alertTypes.includes(event.type) &&
        event.receivedAt.getTime() - event.occurredAt.getTime() <=
          MAX_ALERT_DELAY_MS,
    )
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}
