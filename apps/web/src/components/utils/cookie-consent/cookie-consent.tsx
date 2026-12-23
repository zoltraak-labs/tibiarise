"use client";

import { Button } from "@tibiarise/ui";
import { getCookie, setCookie } from "cookies-next/client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/routing";
import { CookiePreferencesDialog } from "./cookie-preferences-dialog";

export function CookieConsent() {
  const t = useTranslations("CookieConsent.banner");
  const shouldReduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [analyticsConsent, setAnalyticsConsent] = useState(false);

  useEffect(() => {
    // Read existing cookie consent
    const consent = getCookie("tibiarise-consent");
    if (!consent) {
      // Small delay for better page-load aesthetics
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    } else {
      try {
        const parsed = JSON.parse(consent as string);
        setAnalyticsConsent(!!parsed.analytics);
      } catch (_e) {
        setVisible(true);
      }
    }
  }, []);

  // Listen to open-dialog requests from elsewhere (e.g. footer)
  useEffect(() => {
    const handleOpenConsent = () => {
      const consent = getCookie("tibiarise-consent");
      if (consent) {
        try {
          const parsed = JSON.parse(consent as string);
          setAnalyticsConsent(!!parsed.analytics);
        } catch (_e) {}
      }
      setPreferencesOpen(true);
    };

    window.addEventListener(
      "tibiarise-open-cookie-preferences",
      handleOpenConsent,
    );
    return () => {
      window.removeEventListener(
        "tibiarise-open-cookie-preferences",
        handleOpenConsent,
      );
    };
  }, []);

  const saveConsent = (analytics: boolean) => {
    setCookie("tibiarise-consent", JSON.stringify({ analytics, version: 1 }), {
      maxAge: 365 * 24 * 60 * 60,
      path: "/",
    });
    setAnalyticsConsent(analytics);
    setVisible(false);

    // Dispatch event to notify providers instantly
    window.dispatchEvent(
      new CustomEvent("tibiarise-consent-updated", { detail: { analytics } }),
    );
  };

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            initial={
              shouldReduceMotion ? { opacity: 0 } : { y: 40, opacity: 0 }
            }
            animate={{ y: 0, opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { y: 24, opacity: 0 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.12 }
                : { type: "spring", damping: 25, stiffness: 240 }
            }
            role="region"
            aria-label={t("title")}
            className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-[860px] lg:bottom-6"
          >
            <div className="flex flex-col gap-x-4 gap-y-2 rounded-[24px] bg-paper-2 p-2.5 pl-4 shadow-[var(--shadow-lg)] sm:flex-row sm:items-center sm:rounded-full sm:pl-6">
              <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink-2">
                {t("description")}{" "}
                <Link
                  href="/privacy"
                  className="font-medium text-ink underline underline-offset-2 hover:text-brand-text"
                >
                  {t("privacyPolicy")}
                </Link>
                {" · "}
                <button
                  type="button"
                  onClick={() => setPreferencesOpen(true)}
                  className="cursor-pointer font-medium text-ink underline underline-offset-2 hover:text-brand-text"
                >
                  {t("customize")}
                </button>
              </p>
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="secondary"
                  onClick={() => saveConsent(false)}
                  className="h-11 flex-1 whitespace-nowrap sm:flex-none px-4 text-[13px]"
                >
                  {t("essentialOnly")}
                </Button>
                <Button
                  onClick={() => saveConsent(true)}
                  className="h-11 flex-1 whitespace-nowrap sm:flex-none px-5 text-[13px] font-semibold"
                >
                  {t("acceptAll")}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <CookiePreferencesDialog
        open={preferencesOpen}
        onOpenChange={setPreferencesOpen}
        initialAnalytics={analyticsConsent}
        onSave={saveConsent}
      />
    </>
  );
}
