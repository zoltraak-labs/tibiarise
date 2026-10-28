import { NextResponse } from "next/server";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import {
  listParticipants,
  PARTICIPANT_ID_PATTERN,
  upsertParticipant,
} from "@/lib/sse-registry";

/**
 * Updates the name and voice state of a participant already connected to the
 * room's event stream. Presence lives in memory next to the SSE clients.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ inviteCode: string }> },
) {
  const { inviteCode } = await params;
  const limit = rateLimit(`room-presence:${getClientIp(request)}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as {
    pid?: unknown;
    name?: unknown;
    audio?: unknown;
  } | null;
  const pid = typeof body?.pid === "string" ? body.pid : "";
  if (!PARTICIPANT_ID_PATTERN.test(pid)) {
    return NextResponse.json(
      { error: "Invalid participant." },
      { status: 400 },
    );
  }
  if (!listParticipants(inviteCode).some((p) => p.id === pid)) {
    return NextResponse.json({ error: "Not connected." }, { status: 404 });
  }

  upsertParticipant(inviteCode, {
    id: pid,
    name: typeof body?.name === "string" ? body.name : undefined,
    audio: typeof body?.audio === "boolean" ? body.audio : undefined,
  });
  return NextResponse.json({ ok: true });
}
