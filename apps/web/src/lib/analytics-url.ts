/**
 * Keeps names, invite codes and tokens out of what PostHog receives. Every
 * event passes through `sanitizeEvent` (posthog-js `before_send`), so a page
 * such as /pt/character/Some Name reaches PostHog as /pt/character/:name.
 * Pure, so it is tested without a browser.
 */

const LOCALE = "(?:en|pt|es|pl)";

/** Path templates, tried in order after the locale prefix. */
const PATH_TEMPLATES: [RegExp, string][] = [
  [/^\/character\/[^/]+\/conquistas\/?$/, "/character/:name/conquistas"],
  [/^\/character\/[^/]+\/?$/, "/character/:name"],
  [/^\/card\/[^/]+\/?$/, "/card/:name"],
  [/^\/party\/[^/]+\/?$/, "/party/:slug"],
  [/^\/dashboard\/party\/invite\/[^/]+\/?$/, "/dashboard/party/invite/:code"],
  [/^\/dashboard\/party\/(?!invite(?:\/|$))[^/]+\/?$/, "/dashboard/party/:id"],
  [/^\/tools\/boss-companion\/[^/]+\/?$/, "/tools/boss-companion/:code"],
  [/^\/overlay\/[^/]+\/[^/]+\/?$/, "/overlay/:name/:token"],
];

/** The only query parameters kept: campaign attribution. */
const KEPT_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
]);

export function sanitizePath(pathname: string): string {
  const prefix = new RegExp(`^/${LOCALE}(?=/|$)`).exec(pathname)?.[0] ?? "";
  const rest = pathname.slice(prefix.length) || "/";
  for (const [pattern, template] of PATH_TEMPLATES) {
    if (pattern.test(rest)) return `${prefix}${template}`;
  }
  return pathname;
}

function withoutQueryOrHash(value: string): string {
  return value.split(/[?#]/)[0] ?? value;
}

/** A URL or a site-relative path, templated, with only campaign parameters. */
export function sanitizeUrl(value: string): string {
  const relative = value.startsWith("/") && !value.startsWith("//");
  // PostHog uses placeholders such as "$direct" as a referrer.
  if (!relative && !/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return value;
  let url: URL;
  try {
    url = new URL(value, "https://placeholder.invalid");
  } catch {
    return withoutQueryOrHash(value);
  }
  if (!relative && !/^https?:$/.test(url.protocol)) {
    return withoutQueryOrHash(value);
  }

  const kept = new URLSearchParams();
  for (const [key, param] of url.searchParams) {
    if (KEPT_PARAMS.has(key)) kept.append(key, param);
  }
  const query = kept.toString();
  const path = sanitizePath(url.pathname);
  const base = relative ? "" : url.origin;
  return `${base}${path}${query ? `?${query}` : ""}`;
}

function sanitizeValue(key: string, value: unknown): unknown {
  if (typeof value !== "string" || value === "") return value;
  if (/pathname$/i.test(key)) return sanitizePath(withoutQueryOrHash(value));
  if (/(^|_)url$|referrer$/i.test(key)) return sanitizeUrl(value);
  // Autocapture records the links an element carries.
  if (key === "$elements_chain") {
    return value.replace(
      /href="([^"]*)"/g,
      (_match, href: string) => `href="${sanitizeUrl(href)}"`,
    );
  }
  return value;
}

function sanitizeRecord(
  record: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!record) return record;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    clean[key] = sanitizeValue(key, value);
  }
  return clean;
}

type EventLike = {
  properties?: Record<string, unknown>;
  $set?: Record<string, unknown>;
  $set_once?: Record<string, unknown>;
};

/** For posthog-js `before_send`: the same event with its URLs sanitized. */
export function sanitizeEvent<T extends EventLike | null>(event: T): T {
  if (!event) return event;
  return {
    ...event,
    properties: sanitizeRecord(event.properties),
    $set: sanitizeRecord(event.$set),
    $set_once: sanitizeRecord(event.$set_once),
  };
}
