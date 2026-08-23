import { createOnRequestError } from "@posthog/next";
import { hasAnalyticsConsentFromCookieHeader } from "@/lib/analytics-consent";

type RequestHeaders =
  | { get(name: string): string | null | undefined }
  | Record<string, string | string[] | null | undefined>;

function getCookieHeader(
  headers: RequestHeaders | null | undefined,
): string | undefined {
  if (!headers) return undefined;

  const getHeader = (headers as { get?: unknown }).get;
  if (typeof getHeader === "function") {
    return (
      getHeader.call(headers, "cookie") ??
      getHeader.call(headers, "Cookie") ??
      undefined
    );
  }

  const record = headers as Record<
    string,
    string | string[] | null | undefined
  >;
  const cookie = record.cookie ?? record.Cookie;
  return Array.isArray(cookie) ? cookie.join("; ") : (cookie ?? undefined);
}

export const onRequestError = createOnRequestError({
  beforeCapture: ({ request }) =>
    hasAnalyticsConsentFromCookieHeader(getCookieHeader(request.headers))
      ? undefined
      : false,
});
