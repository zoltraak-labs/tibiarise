import { createHash } from "node:crypto";

/**
 * The device-token checks the site and the Party Live service share. Only the
 * hash of a code, secret or token is stored; both sides must run with the
 * same `AUTH_SECRET` to find the same device.
 */
export function hashSecret(
  value: string,
  secret = process.env.AUTH_SECRET ?? "",
): string {
  return createHash("sha256")
    .update(`${secret}:companion:${value}`)
    .digest("hex");
}

/** The token in an `Authorization: Bearer <token>` header value. */
export function bearerToken(header: string | null | undefined): string | null {
  const match = header?.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}
