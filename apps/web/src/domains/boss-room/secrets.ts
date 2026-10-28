import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

// Server-only. Host tokens and participant tokens are bearer secrets: only
// the browser that received one may act with it, so they never appear in a
// projection, an event or a log.

/** 256 random bits, URL-safe. */
export function newSecretToken(): string {
  return randomBytes(32).toString("base64url");
}

/** What the database stores for participant tokens. */
export function hashSecretToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Constant-time comparison. Both sides are hashed first so timingSafeEqual
 * always gets equal-length buffers and the length of the secret never leaks.
 */
export function secretTokenMatches(expected: string, provided: string) {
  return timingSafeEqual(
    createHash("sha256").update(expected).digest(),
    createHash("sha256").update(provided).digest(),
  );
}
