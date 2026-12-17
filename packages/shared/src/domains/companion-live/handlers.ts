import { type LivePace, PAUSED_RETRY_SECONDS, presenceGraceMs } from "./pace";
import {
  type DevicePresence,
  type PartyMemberRow,
  partyPresence,
} from "./presence";

/**
 * The two Party Live routes, so the Next.js site and the always-on service in
 * `apps/live` answer the same way. Each app reads the HTTP request into a
 * `LiveCall` and writes the `LiveReply` back (ADR-0001: no transport types
 * here). Prisma stays behind `LiveStore`.
 */

export type LiveDevice = { id: string; userId: string };

export type LiveCall = {
  /** The bearer token, or null when the request had none. */
  token: string | null;
  /** The parsed JSON body; null when absent or not JSON. */
  body?: unknown;
};

export type LiveReply = {
  status: number;
  body: unknown;
  headers: Record<string, string>;
};

export type LiveStore = {
  savePresence(
    deviceId: string,
    character: string | null,
    at: Date,
  ): Promise<void>;
  /** The members of an active party, oldest first; empty when none. */
  partyMembers(partyId: string): Promise<PartyMemberRow[]>;
  /** The heartbeats of these users' paired devices. */
  devicePresence(userIds: string[]): Promise<DevicePresence[]>;
};

export type LiveDependencies = {
  store: LiveStore;
  now: () => number;
  pace: () => LivePace;
  /** The PAIRED device behind a token, or null. */
  authenticate: (token: string) => Promise<LiveDevice | null>;
  limit: (key: string) => { allowed: boolean };
};

/** Per device and route. The app asks at most every 5 s (see the bounds). */
export const LIVE_RATE_LIMIT = { limit: 20, windowMs: 60_000 } as const;

function reply(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): LiveReply {
  return { status, body, headers: { "Cache-Control": "no-store", ...headers } };
}

function paused(): LiveReply {
  return reply({ error: "paused" }, 503, {
    "Retry-After": String(PAUSED_RETRY_SECONDS),
  });
}

function rateLimited(): LiveReply {
  return reply({ error: "rateLimited" }, 429, {
    "Retry-After": String(LIVE_RATE_LIMIT.windowMs / 1000),
  });
}

/** `{ character: string | null }`, the name trimmed to 1–64 characters. */
function readCharacter(body: unknown): { character: string | null } | null {
  if (typeof body !== "object" || body === null || !("character" in body)) {
    return null;
  }
  const { character } = body as { character: unknown };
  if (character === null) return { character: null };
  if (typeof character !== "string") return null;
  const name = character.trim();
  if (name.length < 1 || name.length > 64) return null;
  return { character: name };
}

export function createLiveHandlers({
  store,
  now,
  pace,
  authenticate,
  limit,
}: LiveDependencies) {
  /**
   * The heartbeat. It carries only the character name read from the Tibia
   * window title, never anything from the screen.
   */
  async function presence(call: LiveCall): Promise<LiveReply> {
    const current = pace();
    if (current.paused) return paused();
    const device = call.token ? await authenticate(call.token) : null;
    if (!device) return reply({ error: "Unauthorized" }, 401);
    if (!limit(`companion-presence:${device.id}`).allowed) return rateLimited();

    const parsed = readCharacter(call.body ?? null);
    if (!parsed) return reply({ error: "invalidRequest" }, 400);

    await store.savePresence(device.id, parsed.character, new Date(now()));
    return reply({
      ok: true,
      nextMs: current.keepaliveMs,
      liveUrl: current.liveUrl,
    });
  }

  /** Who in a party the app's owner belongs to is connected right now. */
  async function party(call: LiveCall, partyId: string): Promise<LiveReply> {
    const current = pace();
    if (current.paused) return paused();
    const device = call.token ? await authenticate(call.token) : null;
    if (!device) return reply({ error: "Unauthorized" }, 401);
    if (!limit(`companion-party-presence:${device.id}`).allowed) {
      return rateLimited();
    }

    const members = await store.partyMembers(partyId);
    // Only members may look: a stranger gets the same answer as a missing party.
    if (!members.some((member) => member.userId === device.userId)) {
      return reply({ error: "notFound" }, 404);
    }
    const devices = await store.devicePresence(
      members.map((member) => member.userId),
    );
    return reply({
      members: partyPresence(
        members,
        devices,
        device.userId,
        now(),
        presenceGraceMs(current.keepaliveMs),
      ),
      nextMs: current.pollMs,
      liveUrl: current.liveUrl,
    });
  }

  return { presence, party };
}
