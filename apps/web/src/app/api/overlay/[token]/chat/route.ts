import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { buildChatReply, parseChatCommand } from "@/domains/overlay";
import { prisma } from "@/lib/db";
import { type AppLocale, formatCompact, INTL_LOCALE } from "@/lib/format";
import { rateLimit } from "@/lib/rate-limit";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";

const LOCALES = Object.keys(INTL_LOCALE) as AppLocale[];
/** A chat bot calls this once per command typed, so the limit is per overlay. */
const LIMIT = 30;
const WINDOW_MS = 60 * 1000;

const text = (body: string, status = 200, cache = "no-store") =>
  new NextResponse(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": cache,
    },
  });

/**
 * A chat command's answer as plain text, for Nightbot, StreamElements or
 * Streamlabs Cloudbot to post in the stream chat:
 * `GET /api/overlay/<token>/chat?cmd=level|meta|recorde&lang=pt|en|es|pl`.
 * There is no tibiarise chat bot: the streamer's own bot calls this link.
 * It answers only while the overlay's "chat commands" switch is on.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const url = new URL(request.url);
  const command = parseChatCommand(url.searchParams.get("cmd"));
  if (!command) return text("Unknown command", 400);

  const limit = await rateLimit(`overlay-chat:${token}`, LIMIT, WINDOW_MS);
  if (!limit.allowed) return text("Too many requests", 429);

  const config = await prisma.overlayConfig.findUnique({
    where: { token },
    select: { userId: true, characterId: true, chatCommands: true },
  });
  if (!config?.chatCommands) return text("Not found", 404);

  // Same rule as the overlay data: the link works only while the owner still
  // owns the character.
  const character = await prisma.character.findFirst({
    where: { id: config.characterId, userId: config.userId },
    select: { name: true },
  });
  const profile = character ? await getCharacterProfile(character.name) : null;
  if (!profile) return text("Not found", 404);

  const requested = url.searchParams.get("lang") ?? "";
  const locale = LOCALES.find((item) => item === requested) ?? "en";
  const t = await getTranslations({ locale, namespace: "Overlay.chat" });
  const reply = buildChatReply(command, buildOverlayPayload(profile), (value) =>
    formatCompact(value, locale),
  );
  return text(t(reply.key, reply.values), 200, "public, max-age=60");
}
