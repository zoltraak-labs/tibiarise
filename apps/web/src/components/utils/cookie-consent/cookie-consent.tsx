"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { getCookie, setCookie } from "cookies-next/client";
import { AnimatePresence, motion } from "framer-motion";
import { CookiePreferencesDialog } from "./cookie-preferences-dialog";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/routing";

export function CookieConsent() {
  const t = useTranslations("CookieConsent.banner");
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
      } catch (e) {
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
        } catch (e) {}
      }
      setPreferencesOpen(true);
    };

    window.addEventListener("tibiarise-open-cookie-preferences", handleOpenConsent);
    return () => {
      window.removeEventListener("tibiarise-open-cookie-preferences", handleOpenConsent);
    };
  }, []);

  const saveConsent = (analytics: boolean) => {
    setCookie(
      "tibiarise-consent",
      JSON.stringify({ analytics, version: 1 }),
      {
        maxAge: 365 * 24 * 60 * 60,
        path: "/",
      }
    );
    setAnalyticsConsent(analytics);
    setVisible(false);

    // Dispatch event to notify providers instantly
    window.dispatchEvent(
      new CustomEvent("tibiarise-consent-updated", { detail: { analytics } })
    );
  };

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-50"
          >
            <div className="relative border border-border/50 bg-card/65 backdrop-blur-xl shadow-large rounded-3xl p-6 overflow-hidden flex flex-col gap-4">
              {/* Premium Glow effect */}
              <div className="absolute top-0 right-0 w-24 h-24 bg-primary/10 rounded-full blur-2xl pointer-events-none" />

              <div className="space-y-1">
                <h3 className="text-lg font-heading font-bold text-foreground flex items-center gap-2">
                  {t("title")}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("description")}{" "}
                  <Link
                    href="/privacy"
                    className="underline text-foreground/80 hover:text-primary transition-colors font-medium"
                  >
                    {t("customize") === "Personalizar" ? "Política de Privacidade" : "Privacy Policy"}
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
                  className="flex-1 text-xs bg-gradient-to-r from-primary to-secondary text-primary-foreground font-semibold rounded-xl shadow-soft"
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
