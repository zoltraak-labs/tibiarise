import { createOnRequestError } from "@posthog/next";
import { after } from "next/server";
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

/**
 * Sends a server exception to PostHog error tracking, only with analytics
 * consent. Next.js calls it for uncaught errors (instrumentation.ts). Routes
 * that answer an error themselves call `captureRouteError`.
 */
export const onRequestError = createOnRequestError({
  beforeCapture: ({ request }) =>
    hasAnalyticsConsentFromCookieHeader(getCookieHeader(request.headers))
      ? undefined
      : false,
});

/**
 * Error tracking for an error that a route handler catches. The capture runs
 * after the response.
 */
export function captureRouteError(
  error: unknown,
  request: Request,
  routePath: string,
): void {
  after(() =>
    onRequestError(error, request, {
      routerKind: "App Router",
      routePath,
      routeType: "route",
    }),
  );
}
