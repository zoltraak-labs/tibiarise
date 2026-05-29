"use client";

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GlowCard } from "@/components/shared/glow-card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Globe, Download, Trash2, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { exportUserDataAction, deleteUserAccountAction } from "@/app/actions/user";
import { signOut } from "next-auth/react";
import { toast } from "sonner";

interface SettingsViewProps {
  initialShowProfitOnHome: boolean;
  onToggle: (currentState: boolean) => Promise<boolean>;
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
    } catch (error) {
      console.error("Failed to export data:", error);
      toast.error("Failed to export data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteUserAccountAction();
      toast.success(t("gdpr.delete.success") || "Your account has been deleted.");
      setDeleteOpen(false);
      await signOut({ callbackUrl: "/" });
    } catch (error) {
      console.error("Failed to delete account:", error);
      toast.error("Failed to delete account. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <div className="container mx-auto py-8 max-w-4xl space-y-6">
      <h1 className="text-3xl font-bold font-heading text-foreground">
        {t("title") || "Settings"}
      </h1>

      {/* 🌐 PUBLIC PRIVACY SETTINGS */}
      <GlowCard className="border border-border/50 bg-card/40 backdrop-blur-md shadow-soft rounded-[2rem] overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            {t("privacy.title") || "Privacy Settings"}
          </CardTitle>
          <CardDescription>
            {t("privacy.description") ||
               "Manage how your data is displayed publicly."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between space-x-2">
            <div className="flex flex-col space-y-1">
              <Label htmlFor="show-profit" className="font-medium text-base">
                {t("profitVisibility.label") || "Show Profits on Homepage"}
              </Label>
              <span className="text-sm text-muted-foreground">
                {t("profitVisibility.description") ||
                   "Allow your recent hunt profits to appear in the live ticker on the homepage."}
              </span>
            </div>
            <Switch
              id="show-profit"
              checked={showProfitOnHome}
              onCheckedChange={handleToggle}
              disabled={loading}
            />
          </div>
        </CardContent>
      </GlowCard>

      {/* 🛡️ GDPR / LGPD DATA CONTROLS */}
      <GlowCard className="border border-border/50 bg-card/40 backdrop-blur-md shadow-soft rounded-[2rem] overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-500">
            <ShieldAlert className="w-5 h-5" />
            {t("gdpr.title") || "Personal Data & Privacy"}
          </CardTitle>
          <CardDescription>
            {t("gdpr.description") ||
               "Manage your personal data, export your history or permanently delete your account in accordance with LGPD & GDPR."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Data Portability Section */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/30 pb-6">
            <div className="flex flex-col space-y-1">
              <Label className="font-medium text-base">
                {t("gdpr.export.label") || "Export My Data"}
              </Label>
              <span className="text-sm text-muted-foreground">
                {t("gdpr.export.description") ||
                  "Download all your personal data and history saved on the platform in JSON format."}
              </span>
            </div>
            <Button
              onClick={handleExportData}
              disabled={exporting || loading}
              variant="outline"
              className="flex gap-2 items-center rounded-xl border-border/50 hover:bg-muted/30 w-full md:w-auto self-start md:self-auto text-xs"
            >
              <Download className="w-4 h-4" />
              {exporting ? t("gdpr.export.loading") || "Processing..." : t("gdpr.export.button") || "Export to JSON"}
            </Button>
          </div>

          {/* Account Deletion Section */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col space-y-1">
              <Label className="font-medium text-base text-red-500">
                {t("gdpr.delete.label") || "Delete My Account"}
              </Label>
              <span className="text-sm text-muted-foreground">
                {t("gdpr.delete.description") ||
                  "Permanently delete your account and all associated data. This action is irreversible."}
              </span>
            </div>
            <Button
              onClick={() => setDeleteOpen(true)}
              disabled={deleting || loading}
              variant="destructive"
              className="flex gap-2 items-center rounded-xl shadow-soft w-full md:w-auto self-start md:self-auto text-xs bg-red-600 hover:bg-red-700 text-white font-semibold"
            >
              <Trash2 className="w-4 h-4" />
              {t("gdpr.delete.button") || "Delete Account"}
            </Button>
          </div>
        </CardContent>
      </GlowCard>

      {/* ⚠️ DELETE ACCOUNT CONFIRMATION MODAL */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-[480px] border border-border/60 bg-card/90 backdrop-blur-xl rounded-3xl p-6 shadow-soft">
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-2xl font-heading font-bold text-red-500 flex items-center gap-2">
              <ShieldAlert className="w-6 h-6" />
              {t("gdpr.delete.dialog.title") || "Account Deletion"}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground leading-relaxed pt-2">
              {t("gdpr.delete.dialog.description") ||
                "Warning: This action is completely irreversible! All of your personal data, linked characters, profit histories, and party groups will be permanently erased from our database. Do you wish to proceed?"}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex-col sm:flex-row gap-2 pt-4">
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteOpen(false)}
              className="w-full sm:w-auto rounded-xl border-border/50 hover:bg-muted/30 text-xs"
            >
              {t("gdpr.delete.dialog.cancel") || "Cancel"}
            </Button>
            <Button
              disabled={deleting}
              onClick={handleDeleteAccount}
              className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl shadow-soft text-xs"
            >
              {deleting ? "..." : (t("gdpr.delete.dialog.confirm") || "Permanently Delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
