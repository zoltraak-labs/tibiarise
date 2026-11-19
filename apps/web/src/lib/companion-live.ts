import { createCompanionLiveStore } from "@tibiarise/database";
import {
  bearerToken,
  createLiveHandlers,
  hashSecret,
  LIVE_RATE_LIMIT,
  type LiveReply,
  readLivePace,
} from "@tibiarise/shared/companion-live";
import { prisma } from "@/lib/db";
import { rateLimitLocal } from "@/lib/rate-limit";

/**
 * The Party Live routes on this site. The same handlers run in `apps/live`;
 * `COMPANION_LIVE_URL` tells the apps to go there instead (see
 * `@tibiarise/shared/companion-live` for the pace and the kill switch).
 */
const store = createCompanionLiveStore(prisma);
const handlers = createLiveHandlers({
  store,
  now: Date.now,
  pace: () => readLivePace(),
  authenticate: (token) => store.pairedDevice(hashSecret(token)),
  // Cheap, high-frequency: a database counter per call would cost more than
  // the abuse it stops (see rateLimitLocal).
  limit: (key) =>
    rateLimitLocal(key, LIVE_RATE_LIMIT.limit, LIVE_RATE_LIMIT.windowMs),
});

function toResponse(reply: LiveReply): Response {
  return Response.json(reply.body, {
    status: reply.status,
    headers: reply.headers,
  });
}

const token = (request: Request) =>
  bearerToken(request.headers.get("authorization"));

/** The companion's heartbeat. */
export async function presencePost(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  return toResponse(await handlers.presence({ token: token(request), body }));
}

/** Who in a party the app's owner belongs to is connected right now. */
export async function partyPresenceGet(
  request: Request,
  partyId: string,
): Promise<Response> {
  return toResponse(await handlers.party({ token: token(request) }, partyId));
}
