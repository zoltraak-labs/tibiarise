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

export function capturePostHogException(
  error: unknown,
  properties?: Record<string, unknown>,
) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;

  const consent = getCookie(ANALYTICS_CONSENT_COOKIE);
  if (!hasAnalyticsConsent(consent)) return;

  posthog.captureException(error, properties);
}

/** True when the consent cookie holds a readable choice (banner hidden). */
function isConsentDecided(value: unknown): boolean {
  if (typeof value !== "string" || value.length === 0) return false;
  try {
    JSON.parse(decodeURIComponent(value));
    return true;
  } catch {
    return false;
  }
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (!key) return;

    const consentCookie = getCookie(ANALYTICS_CONSENT_COOKIE);
    const hasConsent = hasAnalyticsConsent(consentCookie);
    // The cookie banner shows until the visitor decides. Keep PostHog
    // surveys from popping up on top of it: only one prompt at a time.
    const consentDecided = isConsentDecided(consentCookie);

    posthog.init(key, {
      api_host:
        process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      person_profiles: "always", // or 'always' to create profiles for anonymous users as well
      // PostHogPageView below captures every route, the first one included;
      // the automatic capture would count the first page twice.
      capture_pageview: false,
      capture_heatmaps: hasConsent,
      capture_pageleave: hasConsent,
      capture_performance: hasConsent,
      disable_surveys_automatic_display: !consentDecided,
      capture_exceptions: {
        capture_unhandled_errors: true,
        capture_unhandled_rejections: true,
        capture_console_errors: false,
      },
    });

    if (!hasConsent) {
      posthog.opt_out_capturing();
    }

    // Listen to updates
    const handleConsentUpdate = (event: Event) => {
      const customEvent = event as CustomEvent;
      const consentActive = !!customEvent.detail?.analytics;
      // The banner is gone now; surveys may show from here on.
      posthog.set_config({ disable_surveys_automatic_display: false });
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
