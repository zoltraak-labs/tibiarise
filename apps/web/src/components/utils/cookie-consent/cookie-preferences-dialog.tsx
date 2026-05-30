"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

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

  const handleSave = () => {
    onSave(analytics);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] border border-border/60 bg-card/90 backdrop-blur-xl rounded-3xl p-6 shadow-soft">
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-2xl font-heading font-bold text-foreground">
            {t("title")}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
            {t("description")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-6 border-y border-border/30">
          {/* Necessary Cookies Option */}
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label className="text-base font-semibold text-foreground">
                {t("essential.title")}
              </Label>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t("essential.description")}
              </p>
            </div>
            <Switch checked disabled className="mt-1" />
          </div>

          {/* Analytics Cookies Option */}
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label className="text-base font-semibold text-foreground">
                {t("analytics.title")}
              </Label>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t("analytics.description")}
              </p>
            </div>
            <Switch
              checked={analytics}
              onCheckedChange={setAnalytics}
              className="mt-1"
            />
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto rounded-xl border-border/50 hover:bg-muted/30"
          >
            {t("essential.title") === "Necessary Cookies" ? "Cancel" : "Cancelar"}
          </Button>
          <Button
            onClick={handleSave}
            className="w-full sm:w-auto bg-gradient-to-r from-primary to-secondary text-primary-foreground font-semibold rounded-xl shadow-soft"
          >
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
