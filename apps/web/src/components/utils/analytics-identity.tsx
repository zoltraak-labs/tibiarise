"use client";

import { getCookie } from "cookies-next/client";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import posthog from "posthog-js";
import { useEffect, useRef, useState } from "react";
import {
  identify,
  registerContext,
  resetAnalytics,
  takeLoginMethod,
  track,
} from "@/lib/analytics";
import {
  ANALYTICS_CONSENT_COOKIE,
  readConsentDecision,
} from "@/lib/analytics-consent";
import { surfaceOf } from "@/lib/analytics-surface";
import { knownLocale, loginEvents } from "@/lib/login-events";

/**
 * Keeps PostHog's idea of the visitor in step with the site: who is signed in
 * (an id that is not the email), and the context every event carries. Runs
 * again when the visitor accepts analytics cookies.
 */
export function AnalyticsIdentity() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const { resolvedTheme } = useTheme();
  const identified = useRef<string | null>(null);
  // Bumped when consent changes so the effects below run again.
  const [consentVersion, setConsentVersion] = useState(0);

  useEffect(() => {
    const bump = () => setConsentVersion((value) => value + 1);
    window.addEventListener("tibiarise-consent-updated", bump);
    return () => window.removeEventListener("tibiarise-consent-updated", bump);
  }, []);

  const email = session?.user?.email ?? null;
  const locale = pathname?.split("/")[1];

  // biome-ignore lint/correctness/useExhaustiveDependencies: consentVersion re-registers the context after consent is given.
  useEffect(() => {
    // Child effects run before PostHogProvider's init; wait a tick for it.
    const timer = setTimeout(() => {
      registerContext({
        // While the session loads, keep the last known value.
        ...(status === "loading"
          ? {}
          : { logged_in: status === "authenticated" }),
        locale: knownLocale(locale),
        surface: surfaceOf(pathname),
        theme: resolvedTheme ?? "unknown",
        is_pwa: window.matchMedia("(display-mode: standalone)").matches,
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [status, locale, pathname, resolvedTheme, consentVersion]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: locale is only a property of the signup event; a locale switch must not cancel the in-flight identify.
  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      if (posthog.get_property?.("$user_state") === "identified") {
        resetAnalytics();
      }
      identified.current = null;
      return;
    }
    if (!email || identified.current === `${email}:${consentVersion}`) return;
    identified.current = `${email}:${consentVersion}`;

    let cancelled = false;
    fetch("/api/user/analytics", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then(
        (
          body: {
            id: string;
            traits: Record<string, unknown> | null;
            newAccount?: boolean;
          } | null,
        ) => {
          if (cancelled || !body) return;
          identify(body.id, body.traits);
          const method = takeLoginMethod();
          for (const event of loginEvents({
            method,
            newAccount: body.newAccount === true,
            locale: knownLocale(locale),
          })) {
            track(event.name, event.properties);
          }
        },
      )
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [status, email, consentVersion]);

  // Tell the account what the browser chose, once per choice, so server-side
  // usage events follow the same yes or no. Undecided sends nothing.
  const reportedConsent = useRef<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: consentVersion re-reads the cookie after the visitor chooses.
  useEffect(() => {
    if (status !== "authenticated" || !email) return;
    const decision = readConsentDecision(getCookie(ANALYTICS_CONSENT_COOKIE));
    if (decision === null) return;
    const key = `${email}:${decision}`;
    if (reportedConsent.current === key) return;
    reportedConsent.current = key;
    fetch("/api/user/analytics", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consent: decision }),
    }).catch(() => {
      reportedConsent.current = null;
    });
  }, [status, email, consentVersion]);

  return null;
}
