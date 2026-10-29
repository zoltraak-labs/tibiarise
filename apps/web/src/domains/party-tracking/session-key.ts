import { createHash } from "node:crypto";
import { parseSessionData } from "@/services/loot-split/parse-players-data";

/**
 * Identifies one Party Hunt Analyser session: its time range plus its leader.
 * Copying the same analyser twice gives the same key; a session with the
 * same times but another leader is a different hunt. Null when the text is
 * not a session log.
 */
export function huntSessionKey(raw: string): string | null {
  const parsed = parseSessionData(raw);
  if (typeof parsed === "string") return null;

  const leader =
    raw.match(/^[ \t]*(.+?)[ \t]*\(Leader\)[ \t]*$/m)?.[1]?.trim() ?? "";
  return createHash("sha256")
    .update(`${parsed.dateFrom}|${parsed.dateTo}|${leader.toLowerCase()}`)
    .digest("hex");
}
