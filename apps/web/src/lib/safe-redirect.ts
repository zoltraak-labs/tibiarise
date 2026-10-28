const MAX_CALLBACK_LENGTH = 512;

// Login callbacks must never leave the app: a forged or user-supplied
// callbackUrl must not become an open redirect. Only same-origin relative
// paths survive: absolute URLs, protocol-relative ("//host"), backslash
// variants and encoded equivalents are all rejected.
export function sanitizeCallbackUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > MAX_CALLBACK_LENGTH) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }

  if (!decoded.startsWith("/")) return null;
  if (decoded.startsWith("//") || decoded.startsWith("/\\")) return null;
  if (decoded.includes("\\")) return null;
  if (decoded.includes("://")) return null;
  // A "//" further in (e.g. "/login?next=//evil.com") is a nested
  // protocol-relative vector for downstream redirects; no internal route
  // needs a double slash, so it is rejected outright.
  if (decoded.slice(1).includes("//")) return null;
  for (let i = 0; i < decoded.length; i++) {
    const code = decoded.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return null;
  }

  return value;
}

// Reads the intent preserved by the middleware redirect (?callbackUrl=...)
// at click time, so no hook is needed and prerendered layouts stay static.
export function getLoginCallbackUrl(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    sanitizeCallbackUrl(
      new URLSearchParams(window.location.search).get("callbackUrl"),
    ) ?? undefined
  );
}

/** Login page href (locale-less) that carries the pending callbackUrl, if any. */
export function getLoginHref(): string {
  const callbackUrl = getLoginCallbackUrl();
  return callbackUrl
    ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "/login";
}

// Removes only the login notice flag, keeping callbackUrl (and any other
// param) in the URL until the user actually logs in.
export function stripLoginRequiredParam(query: string): string {
  const params = new URLSearchParams(query);
  params.delete("loginRequired");
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}
