import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";

import type { LiveCall, LiveReply } from "@tibiarise/shared/companion-live";
import { bearerToken } from "@tibiarise/shared/companion-live";

/**
 * A plain Node HTTP server in front of the Party Live handlers. It serves the
 * same paths as the site, so the app only swaps the host.
 */

export type LiveRoutes = {
  presence(call: LiveCall): Promise<LiveReply>;
  party(call: LiveCall, partyId: string): Promise<LiveReply>;
};

export type LiveRequest = {
  method: string;
  path: string;
  authorization: string | null;
  /** The raw body; parsed as JSON for the heartbeat. */
  body: string;
};

const PARTY_PATH = /^\/api\/companion\/parties\/([^/]+)\/presence$/;
/** A heartbeat body is a character name; anything bigger is not one. */
export const MAX_BODY_BYTES = 4_096;

function answer(body: unknown, status: number): LiveReply {
  return { status, body, headers: { "Cache-Control": "no-store" } };
}

function json(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function route(
  request: LiveRequest,
  routes: LiveRoutes,
): Promise<LiveReply> {
  const pathname = request.path.split("?")[0];
  const token = bearerToken(request.authorization);
  if (pathname === "/health") return answer({ ok: true }, 200);
  if (pathname === "/api/companion/presence") {
    if (request.method !== "POST") return answer({ error: "method" }, 405);
    return routes.presence({ token, body: json(request.body) });
  }
  const party = PARTY_PATH.exec(pathname);
  if (party) {
    if (request.method !== "GET") return answer({ error: "method" }, 405);
    return routes.party({ token }, decodeURIComponent(party[1]));
  }
  // Not "notFound": the app reads that one as "not in this party".
  return answer({ error: "noRoute" }, 404);
}

class TooLarge extends Error {}

async function readBody(incoming: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of incoming) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new TooLarge();
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

function toRequest(incoming: IncomingMessage, body: Buffer): LiveRequest {
  return {
    method: incoming.method ?? "GET",
    path: incoming.url ?? "/",
    authorization: incoming.headers.authorization ?? null,
    body: body.toString("utf8"),
  };
}

function send(outgoing: ServerResponse, reply: LiveReply) {
  outgoing.statusCode = reply.status;
  for (const [name, value] of Object.entries(reply.headers)) {
    outgoing.setHeader(name, value);
  }
  outgoing.setHeader("Content-Type", "application/json");
  outgoing.end(JSON.stringify(reply.body));
}

export function createLiveServer(
  routes: LiveRoutes,
  onError: (error: unknown) => void = console.error,
): Server {
  return createServer(async (incoming, outgoing) => {
    try {
      const body = await readBody(incoming);
      send(outgoing, await route(toRequest(incoming, body), routes));
    } catch (error) {
      if (error instanceof TooLarge) {
        send(outgoing, answer({ error: "tooLarge" }, 413));
        return;
      }
      onError(error);
      if (!outgoing.headersSent) {
        send(outgoing, answer({ error: "server" }, 500));
      }
    }
  });
}
