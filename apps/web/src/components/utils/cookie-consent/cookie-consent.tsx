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
            className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-50"
          >
            <div className="relative border border-border/50 bg-card rounded-xl p-6 overflow-hidden flex flex-col gap-4">
              <div className="space-y-1">
                <h3 className="text-lg font-sans font-medium text-foreground flex items-center gap-2">
                  {t("title")}
                </h3>
                <p className="text-xs text-ink leading-relaxed">
                  {t("description")}{" "}
                  <Link
                    href="/privacy"
                    className="underline text-foreground/80 hover:text-primary transition-colors font-medium"
                  >
                    {t("customize") === "Personalizar"
                      ? "Política de Privacidade"
                      : "Privacy Policy"}
                  </Link>
                  .
                </p>
              </div>

              <div className="flex flex-wrap md:flex-nowrap gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setPreferencesOpen(true)}
                  className="flex-1 text-xs rounded-xl border-border/50 hover:bg-muted/30"
                >
                  {t("customize")}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => saveConsent(false)}
                  className="flex-1 text-xs rounded-xl hover:bg-secondary/80 text-secondary-foreground"
                >
                  {t("essentialOnly")}
                </Button>
                <Button
                  onClick={() => saveConsent(true)}
                  className="flex-1 text-xs bg-primary text-primary-foreground font-semibold rounded-xl"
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
