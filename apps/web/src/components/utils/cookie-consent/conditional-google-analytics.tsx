"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import { getCookie } from "cookies-next/client";
import { useEffect, useState } from "react";

interface ConditionalGoogleAnalyticsProps {
  gaId: string;
}

export function ConditionalGoogleAnalytics({
  gaId,
}: ConditionalGoogleAnalyticsProps) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    // Check initial cookie state
    const consent = getCookie("tibiarise-consent");
    if (consent) {
      try {
        const parsed = JSON.parse(consent as string);
        setEnabled(!!parsed.analytics);
      } catch (_e) {}
    }

    // Listen to updates
    const handleConsentUpdate = (event: Event) => {
      const customEvent = event as CustomEvent;
      setEnabled(!!customEvent.detail?.analytics);
    };

    window.addEventListener("tibiarise-consent-updated", handleConsentUpdate);
    return () => {
      window.removeEventListener(
        "tibiarise-consent-updated",
        handleConsentUpdate,
      );
    };
  }, []);

  if (!enabled || !gaId || gaId === "undefined") {
    return null;
  }

  return <GoogleAnalytics gaId={gaId} />;
}
