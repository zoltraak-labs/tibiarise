/**
 * The URL Auth.js should see for a request to /api/auth/*.
 *
 * Self-hosted, Next's standalone server builds request.url from HOSTNAME and
 * PORT (https://0.0.0.0:3000/...), not from the domain the browser used. The
 * auth route handlers read that URL for the OAuth redirect_uri and for every
 * redirect, so Google and Discord sign-ins failed and errors sent people to
 * 0.0.0.0. When AUTH_URL is set, next-auth already rewrites the origin; when
 * it is not, take the origin from the proxy headers, the same way Auth.js
 * does for server actions.
 *
 * Returns null when the URL is already right or there is nothing to go on.
 */
export function publicAuthUrl(
  requestUrl: string,
  headers: Headers,
  env: { AUTH_URL?: string; NEXTAUTH_URL?: string },
): string | null {
  if (env.AUTH_URL || env.NEXTAUTH_URL) return null;

  const host = firstValue(
    headers.get("x-forwarded-host") ?? headers.get("host"),
  );
  if (!host) return null;

  const url = new URL(requestUrl);
  const forwardedProto = firstValue(headers.get("x-forwarded-proto"));
  const protocol =
    forwardedProto === "http" || forwardedProto === "https"
      ? `${forwardedProto}:`
      : url.protocol;

  let origin: URL;
  try {
    origin = new URL(`${protocol}//${host}`);
  } catch {
    return null;
  }
  if (origin.origin === url.origin) return null;

  return new URL(`${url.pathname}${url.search}`, origin).toString();
}

/** Proxies may chain values ("a, b"); the first is the client-facing one. */
function firstValue(value: string | null): string | null {
  const first = value?.split(",")[0]?.trim();
  return first ? first : null;
}
