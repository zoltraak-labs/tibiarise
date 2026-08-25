// app/providers.tsx
"use client";

import { getCookie } from "cookies-next/client";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { PostHogProvider as PHProvider, usePostHog } from "posthog-js/react";
import { Suspense, useEffect } from "react";
import {
  ANALYTICS_CONSENT_COOKIE,
  hasAnalyticsConsent,
} from "@/lib/analytics-consent";

// Next.js throws these as control flow, not as bugs: `redirect()` throws
// NEXT_REDIRECT and `notFound()` throws NEXT_NOT_FOUND. next-auth v5 `signIn()`
// throws NEXT_REDIRECT too. Do not report them as exceptions.
const NEXT_CONTROL_FLOW_CODES = ["NEXT_REDIRECT", "NEXT_NOT_FOUND"];

function isNextControlFlowCode(value: unknown): boolean {
  return (
    typeof value === "string" &&
    NEXT_CONTROL_FLOW_CODES.some((code) => value.startsWith(code))
  );
}

function isNextControlFlowError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { digest, message } = error as {
    digest?: unknown;
    message?: unknown;
  };
  return isNextControlFlowCode(digest) || isNextControlFlowCode(message);
}

export function capturePostHogException(
  error: unknown,
  properties?: Record<string, unknown>,
) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  if (isNextControlFlowError(error)) return;

  const consent = getCookie(ANALYTICS_CONSENT_COOKIE);
  if (!hasAnalyticsConsent(consent)) return;

  posthog.captureException(error, properties);
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (!key) return;

    const hasConsent = hasAnalyticsConsent(getCookie(ANALYTICS_CONSENT_COOKIE));

    posthog.init(key, {
      api_host:
        process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      person_profiles: "always", // or 'always' to create profiles for anonymous users as well
      capture_pageview: hasConsent,
      capture_heatmaps: hasConsent,
      capture_pageleave: hasConsent,
      capture_performance: hasConsent,
      capture_exceptions: {
        capture_unhandled_errors: true,
        capture_unhandled_rejections: true,
        capture_console_errors: false,
      },
      before_send: (event) => {
        if (!event) return event;

        const exceptions = event.properties?.$exception_list;
        if (
          Array.isArray(exceptions) &&
          exceptions.some(
            (exception) =>
              isNextControlFlowCode(exception?.value) ||
              isNextControlFlowCode(exception?.type),
          )
        ) {
          return null;
        }

        return event;
      },
    });

    if (!hasConsent) {
      posthog.opt_out_capturing();
    }

    // Listen to updates
    const handleConsentUpdate = (event: Event) => {
      const customEvent = event as CustomEvent;
      const consentActive = !!customEvent.detail?.analytics;
      if (consentActive) {
        posthog.opt_in_capturing();
      } else {
        posthog.opt_out_capturing();
      }
    };

    window.addEventListener("tibiarise-consent-updated", handleConsentUpdate);
    return () => {
      window.removeEventListener(
        "tibiarise-consent-updated",
        handleConsentUpdate,
      );
    };
  }, []);

  return (
    <PHProvider client={posthog}>
      <SuspendedPostHogPageView />
      {children}
    </PHProvider>
  );
}

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const posthog = usePostHog();

  // Track pageviews
  useEffect(() => {
    if (pathname && posthog) {
      // Safely check consent before capturing pageview
      const hasConsent = hasAnalyticsConsent(
        getCookie(ANALYTICS_CONSENT_COOKIE),
      );

      if (hasConsent) {
        let url = window.origin + pathname;
        if (searchParams.toString()) {
          url = `${url}?${searchParams.toString()}`;
        }

        posthog.capture("$pageview", { $current_url: url });
      }
    }
  }, [pathname, searchParams, posthog]);

  return null;
}

// Wrap PostHogPageView in Suspense to avoid the useSearchParams usage above
// from de-opting the whole app into client-side rendering
// See: https://nextjs.org/docs/messages/deopted-into-client-rendering
function SuspendedPostHogPageView() {
  return (
    <Suspense fallback={null}>
      <PostHogPageView />
    </Suspense>
  );
}
