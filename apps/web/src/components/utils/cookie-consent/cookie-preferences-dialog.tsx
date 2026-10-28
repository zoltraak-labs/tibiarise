"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Toggle,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

interface CookiePreferencesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialAnalytics: boolean;
  onSave: (analytics: boolean) => void;
}

export function CookiePreferencesDialog({
  open,
  onOpenChange,
  initialAnalytics,
  onSave,
}: CookiePreferencesDialogProps) {
  const t = useTranslations("CookieConsent.dialog");
  const [analytics, setAnalytics] = useState(initialAnalytics);

  // Reopening the dialog starts from the saved choice.
  useEffect(() => {
    if (open) setAnalytics(initialAnalytics);
  }, [open, initialAnalytics]);

  const handleSave = () => {
    onSave(analytics);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[28px] border-0 bg-paper-2 shadow-[var(--shadow-lg)] sm:max-w-[500px]">
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-semibold tracking-[-0.02em] text-ink">
            {t("title")}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-ink-2">
            {t("description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2 py-2">
          <div className="rounded-[18px] bg-paper-3 px-4 py-2">
            <Toggle
              label={t("essential.title")}
              description={t("essential.description")}
              checked
              disabled
            />
          </div>
          <div className="rounded-[18px] bg-paper-3 px-4 py-2">
            <Toggle
              label={t("analytics.title")}
              description={t("analytics.description")}
              checked={analytics}
              onCheckedChange={setAnalytics}
            />
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <Button
            variant="secondary"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            {t("cancel")}
          </Button>
          <Button
            onClick={handleSave}
            className="w-full font-semibold sm:w-auto"
          >
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
