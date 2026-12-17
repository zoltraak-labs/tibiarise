// app/providers.tsx
"use client";

import { getCookie } from "cookies-next/client";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { PostHogProvider as PHProvider, usePostHog } from "posthog-js/react";
import { Suspense, useEffect, useState } from "react";
import {
  ANALYTICS_CONSENT_COOKIE,
  hasAnalyticsConsent,
} from "@/lib/analytics-consent";
import { sanitizeEvent } from "@/lib/analytics-url";

export function capturePostHogException(
  error: unknown,
  properties?: Record<string, unknown>,
) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY || !posthog.__loaded) return;

  const consent = getCookie(ANALYTICS_CONSENT_COOKIE);
  if (!hasAnalyticsConsent(consent)) return;

  posthog.captureException(error, properties);
}

/**
 * PostHog loads only after the visitor accepts analytics cookies: until then
 * no request leaves for PostHog (not even its config or flags), and a visitor
 * who declines is never contacted. URLs are sanitized before they are sent
 * (see lib/analytics-url.ts).
 */
export function PostHogProvider({ children }: { children: React.ReactNode }) {
  // True once PostHog is running, so the page view can be sent.
  const [active, setActive] = useState(false);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (!key) return;

    const start = () => {
      if (!posthog.__loaded) {
        posthog.init(key, {
          api_host: "/ingest",
          ui_host: "https://us.posthog.com",
          person_profiles: "identified_only",
          persistence: "localStorage+cookie",
          before_send: sanitizeEvent,
          // PostHogPageView below captures every route, the first one
          // included; the automatic capture would count the first page twice.
          capture_pageview: false,
          capture_heatmaps: true,
          capture_pageleave: true,
          capture_performance: true,
          capture_exceptions: {
            capture_unhandled_errors: true,
            capture_unhandled_rejections: true,
            capture_console_errors: false,
          },
        });
      } else if (!posthog.has_opted_in_capturing()) {
        // Back after a withdrawal. No $opt_in event: it only inflated counts.
        posthog.opt_in_capturing({ captureEventName: false });
        posthog.set_config({ persistence: "localStorage+cookie" });
      }
      setActive(true);
    };

    if (hasAnalyticsConsent(getCookie(ANALYTICS_CONSENT_COOKIE))) start();

    const handleConsentUpdate = (event: Event) => {
      const consentActive = !!(event as CustomEvent).detail?.analytics;
      if (consentActive) {
        start();
      } else if (posthog.__loaded) {
        posthog.opt_out_capturing();
        posthog.set_config({ persistence: "memory" });
        setActive(false);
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
      <SuspendedPostHogPageView active={active} />
      {children}
    </PHProvider>
  );
}

function PostHogPageView({ active }: { active: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const posthog = usePostHog();

  // Runs for every route, and once when PostHog starts, so the page where the
  // visitor accepted cookies is counted too.
  useEffect(() => {
    if (!active || !pathname || !posthog) return;
    let url = window.origin + pathname;
    if (searchParams.toString()) {
      url = `${url}?${searchParams.toString()}`;
    }
    posthog.capture("$pageview", { $current_url: url });
  }, [active, pathname, searchParams, posthog]);

  return null;
}

// Wrap PostHogPageView in Suspense to avoid the useSearchParams usage above
// from de-opting the whole app into client-side rendering
// See: https://nextjs.org/docs/messages/deopted-into-client-rendering
function SuspendedPostHogPageView({ active }: { active: boolean }) {
  return (
    <Suspense fallback={null}>
      <PostHogPageView active={active} />
    </Suspense>
  );
}
