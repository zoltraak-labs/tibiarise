"use client";

import { Label, Card } from "@tibiarise/ui";
import { Switch } from "@tibiarise/ui";
import { Button } from "@tibiarise/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@tibiarise/ui";
import { Globe, Download, Trash2, ShieldAlert, Bell } from "lucide-react";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  exportUserDataAction,
  deleteUserAccountAction,
} from "@/app/actions/user";
import { signOut } from "next-auth/react";
import { toast } from "sonner";

interface SettingsViewProps {
  initialShowProfitOnHome: boolean;
  onToggle: (currentState: boolean) => Promise<boolean>;
}

function Section({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Card radius="md" padding="none" className="overflow-hidden">
      <div className="px-5 py-3 border-b border-border/50">
        <div className="font-mono text-[9px] tracking-[0.1em] uppercase text-muted-foreground font-medium">
          {label}
        </div>
      </div>
      <div className="divide-y divide-border/40">{children}</div>
    </Card>
  );
}

function SettingRow({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action: React.ReactNode;
}) {
  return (
    <div className="px-5 py-4 flex items-center justify-between gap-6">
      <div>
        <div className="text-[13px] font-medium text-foreground mb-0.5">
          {title}
        </div>
        <div className="text-[12px] text-muted-foreground leading-snug max-w-sm">
          {description}
        </div>
      </div>
      <div className="flex-shrink-0">{action}</div>
    </div>
  );
}

export function SettingsView({
  initialShowProfitOnHome,
  onToggle,
}: SettingsViewProps) {
  const [showProfitOnHome, setShowProfitOnHome] = useState(
    initialShowProfitOnHome,
  );
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const t = useTranslations("Dashboard.SettingsPage");

  const handleToggle = async () => {
    setLoading(true);
    try {
      const newState = await onToggle(showProfitOnHome);
      setShowProfitOnHome(newState);
    } catch (error) {
      console.error("Failed to toggle setting:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const data = await exportUserDataAction();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tibiarise_data_export_${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(t("gdpr.export.success") || "Data exported successfully!");
    } catch {
      toast.error("Failed to export data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteUserAccountAction();
      toast.success(
        t("gdpr.delete.success") || "Your account has been deleted.",
      );
      setDeleteOpen(false);
      await signOut({ callbackUrl: "/" });
    } catch {
      toast.error("Failed to delete account. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh mx-auto">
      {/* Breadcrumb */}
      <div className="font-mono text-[11px] text-muted-foreground flex items-center gap-1.5 mb-3">
        <Link href="/" className="text-sage hover:underline">
          Home
        </Link>
        <span>›</span>
        <span>{t("title") || "Settings"}</span>
      </div>

      {/* Header */}
      <div className="pb-6 mb-6 border-b border-border/50">
        <h1 className="text-[30px] font-medium tracking-[-0.03em] text-foreground mb-1">
          {t("title") || "Settings"}
        </h1>
        <p className="font-mono text-[12px] text-muted-foreground">
          Manage your account preferences.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {/* Privacy */}
        <Section label={t("privacy.title") || "Privacy"}>
          <SettingRow
            title={t("profitVisibility.label") || "Show profits on homepage"}
            description={
              t("profitVisibility.description") ||
              "Allow your recent hunt profits to appear in the live ticker on the homepage."
            }
            action={
              <Switch
                id="show-profit"
                checked={showProfitOnHome}
                onCheckedChange={handleToggle}
                disabled={loading}
              />
            }
          />
        </Section>

        {/* Notifications (placeholder) */}
        <Section label="Notifications">
          <SettingRow
            title="Boss alerts"
            description="Receive notifications when tracked bosses respawn."
            action={<Switch disabled />}
          />
          <SettingRow
            title="Weekly digest"
            description="Receive a weekly summary of your character's progress."
            action={<Switch disabled />}
          />
        </Section>

        {/* Personal data */}
        <Section label={t("gdpr.title") || "Personal Data"}>
          <SettingRow
            title={t("gdpr.export.label") || "Export my data"}
            description={
              t("gdpr.export.description") ||
              "Download all your data in JSON format."
            }
            action={
              <Button
                onClick={handleExportData}
                disabled={exporting || loading}
                variant="outline"
                className="h-8 px-4 rounded-[var(--radius-sm)] text-[12px] gap-1.5 border-border/60"
              >
                <Download className="w-3.5 h-3.5" />
                {exporting
                  ? t("gdpr.export.loading") || "…"
                  : t("gdpr.export.button") || "Export JSON"}
              </Button>
            }
          />
          <SettingRow
            title={t("gdpr.delete.label") || "Delete my account"}
            description={
              t("gdpr.delete.description") ||
              "Permanently erase all your data. This cannot be undone."
            }
            action={
              <Button
                onClick={() => setDeleteOpen(true)}
                disabled={deleting || loading}
                variant="destructive"
                className="h-8 px-4 rounded-[var(--radius-sm)] text-[12px] gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t("gdpr.delete.button") || "Delete account"}
              </Button>
            }
          />
        </Section>
      </div>

      {/* Delete confirmation dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-[480px] border-border/60 bg-card rounded-[var(--radius-md)] p-6">
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-[18px] font-medium text-destructive flex items-center gap-2">
              <ShieldAlert className="w-5 h-5" />
              {t("gdpr.delete.dialog.title") || "Delete Account"}
            </DialogTitle>
            <DialogDescription className="text-[13px] text-muted-foreground leading-relaxed">
              {t("gdpr.delete.dialog.description") ||
                "This action is irreversible. All your data, linked characters, and hunt histories will be permanently deleted."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteOpen(false)}
              className="h-9 px-5 rounded-[var(--radius-sm)] text-[13px]"
            >
              {t("gdpr.delete.dialog.cancel") || "Cancel"}
            </Button>
            <Button
              disabled={deleting}
              onClick={handleDeleteAccount}
              variant="destructive"
              className="h-9 px-5 rounded-[var(--radius-sm)] text-[13px]"
            >
              {deleting
                ? "…"
                : t("gdpr.delete.dialog.confirm") || "Permanently delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
