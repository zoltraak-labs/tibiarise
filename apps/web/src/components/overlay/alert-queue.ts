/** How long each live alert stays on stream. */
export const ALERT_DWELL_MS = 6000;

export interface LiveAlert {
  id: string;
  type: string;
  name: string | null;
  occurredAt: string;
}

export interface AlertQueueState {
  waiting: LiveAlert[];
  current: { alert: LiveAlert; shownAt: number } | null;
  /** Ids already queued or shown, so a repeated poll never alerts twice. */
  seen: string[];
}

export const emptyAlertQueue: AlertQueueState = {
  waiting: [],
  current: null,
  seen: [],
};

const SEEN_LIMIT = 200;

/** Adds newly polled alerts, in the order they happened in game. */
export function enqueueAlerts(
  state: AlertQueueState,
  alerts: LiveAlert[],
): AlertQueueState {
  const seen = new Set(state.seen);
  const fresh = alerts.filter((alert) => !seen.has(alert.id));
  if (fresh.length === 0) return state;
  for (const alert of fresh) seen.add(alert.id);
  return {
    ...state,
    waiting: [...state.waiting, ...fresh].sort(
      (a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt),
    ),
    seen: [...seen].slice(-SEEN_LIMIT),
  };
}

/** Moves the queue forward: retires the shown alert after its dwell time and shows the next. */
export function tickAlerts(
  state: AlertQueueState,
  now: number,
): AlertQueueState {
  let { current, waiting } = state;
  if (current && now - current.shownAt >= ALERT_DWELL_MS) current = null;
  if (!current && waiting.length > 0) {
    current = { alert: waiting[0], shownAt: now };
    waiting = waiting.slice(1);
  }
  if (current === state.current && waiting === state.waiting) return state;
  return { ...state, current, waiting };
}
