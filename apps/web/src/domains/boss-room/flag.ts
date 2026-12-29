/**
 * Boss Timers is switched off for now. Off, both pages redirect to /tools, the
 * room API answers 404, and nothing links to it. Code, texts and the room
 * tables stay, so `true` brings it back (then also add the path again to
 * `scripts/assert-next-rendering.js`).
 */
export const BOSS_TIMERS_ENABLED: boolean = false;

export const BOSS_TIMERS_PATH = "/tools/boss-companion";

/** Drops the Boss Timers entry from a list of links while it is off. */
export function withoutDisabledTools<T extends object>(
  links: readonly T[],
  enabled = BOSS_TIMERS_ENABLED,
): T[] {
  return links.filter(
    (link) => enabled || !("href" in link && link.href === BOSS_TIMERS_PATH),
  );
}

type RouteHandler<Args extends unknown[]> = (
  ...args: Args
) => Promise<Response>;

/** The handler itself, or a 404 while the tool is off. */
export function bossTimersRoute<Args extends unknown[]>(
  handler: RouteHandler<Args>,
  enabled = BOSS_TIMERS_ENABLED,
): RouteHandler<Args> {
  if (enabled) return handler;
  return async () => Response.json({ error: "Not found" }, { status: 404 });
}
