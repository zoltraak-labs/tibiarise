import { createHash } from "node:crypto";
import { extractSessionData } from "@tibiarise/shared";

/**
 * Identifies one solo Hunt Analyser session by its time range. Copying the
 * same analyser twice gives the same key, so it is saved to a character's
 * profit once. Null for party logs and for text that is not a session.
 */
export function soloSessionKey(raw: string): string | null {
  const parsed = extractSessionData(raw);
  if (!parsed || parsed.party) return null;
  const range = raw.match(/From (.+?) to (.+?)\s*$/m);
  if (!range) return null;
  return createHash("sha256")
    .update(`solo|${range[1].trim()}|${range[2].trim()}`)
    .digest("hex");
}
