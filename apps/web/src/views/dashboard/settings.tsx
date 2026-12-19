"use client";

import {
  DownloadIcon as Download,
  ShieldWarningIcon as ShieldAlert,
  TrashIcon as Trash2,
} from "@phosphor-icons/react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  type FrameTier,
  ProfileFrame,
  Switch,
  VocationAvatar,
} from "@tibiarise/ui";
import { signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setProfileFrame } from "@/app/actions/achievements";
import {
  deleteUserAccountAction,
  exportUserDataAction,
} from "@/app/actions/user";
import { PetSettings } from "@/components/pet/pet-settings";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export interface FrameCharacter {
  name: string;
  vocation: string | null;
  avatarUrl: string | null;
  /** Highest tier the character earned. */
  tier: FrameTier;
  /** Frame the owner picked, below the earned one; null follows the earned tier. */
  chosen?: FrameTier | null;
}

interface SettingsViewProps {
  /** Riselings are on; the pet section shows with its state, or an empty note. */
  petSettings?: {
    pet: import("@/domains/pet/pet-state").PetState | null;
  } | null;
  initialShowProfitOnHome: boolean;
  onToggle: (currentState: boolean) => Promise<boolean>;
  /** Character whose earned tier sets the frame; null when the user has none. */
  frame: FrameCharacter | null;
}

const FRAME_TIERS: FrameTier[] = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];

/**
 * Frames by tier. The owner can use any frame already earned; the choice is
 * saved on the account and each profile caps it at what that character
 * earned. Picking the highest earned frame goes back to following new tiers.
 */
function FrameSection({ frame }: { frame: FrameCharacter }) {
  const t = useTranslations("Dashboard.SettingsPage.frame");
  const earned = FRAME_TIERS.indexOf(frame.tier);
  const [chosen, setChosen] = useState<FrameTier | null>(frame.chosen ?? null);
  const [pending, startTransition] = useTransition();
  const inUse =
    chosen && FRAME_TIERS.indexOf(chosen) < earned ? chosen : frame.tier;

  const pick = (tier: FrameTier) => {
    if (pending || tier === inUse) return;
    const previous = chosen;
    setChosen(FRAME_TIERS.indexOf(tier) === earned ? null : tier);
    startTransition(async () => {
      const result = await setProfileFrame(tier);
      if (!result.ok) {
        setChosen(previous);
        toast.error(t("error"));
      }
    });
  };

  return (
    <section
      data-reveal=""
      aria-labelledby="settings-frame"
      className="rounded-[28px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <h2
        id="settings-frame"
        className="mb-4 text-[13px] font-medium text-ink-3"
      >
        {t("title")}
      </h2>
      <ul className="flex flex-wrap items-end gap-[18px]">
        {FRAME_TIERS.map((tier, index) => {
          const owned = index <= earned;
          const current = tier === inUse;
          return (
            <li key={tier}>
              <button
                type="button"
                disabled={!owned || pending}
                aria-pressed={current}
                onClick={() => pick(tier)}
                className={cn(
                  "flex cursor-pointer flex-col items-center gap-2 rounded-[24px] border-2 bg-paper-3 px-3.5 pt-3.5 pb-2.5 disabled:cursor-default",
                  current ? "border-brand" : "border-transparent",
                  !owned && "opacity-45",
                )}
              >
                <ProfileFrame tier={tier} size={72}>
                  <VocationAvatar
                    vocation={frame.vocation}
                    name={frame.name}
                    photoUrl={frame.avatarUrl}
                    size="fill"
                  />
                </ProfileFrame>
                <span className="text-[12px] text-ink">
                  {owned
                    ? t(`tiers.${tier}`)
                    : t("locked", { name: t(`tiers.${tier}`) })}
                </span>
                {current && <span className="sr-only">{t("inUse")}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3.5 text-[13px] text-ink-3">
        {t("hint", { name: frame.name })}
      </p>
    </section>
  );
}

function Section({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section
      data-reveal=""
      aria-labelledby={id}
      className="rounded-[28px] bg-paper-2 px-6 py-2 shadow-[var(--shadow)]"
    >
      <h2 id={id} className="mb-1 mt-4 text-[13px] font-medium text-ink-3">
        {label}
      </h2>
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

function SettingRow({
  title,
  description,
  action,
  danger,
}: {
  title: string;
  description: string;
  action: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <div
          className={
            danger ? "font-medium text-danger" : "font-medium text-ink"
          }
        >
          {title}
        </div>
        <div className="text-[13px] text-ink-3">{description}</div>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}

export function SettingsView({
  initialShowProfitOnHome,
  onToggle,
  frame,
  petSettings = null,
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
      toast.success(t("gdpr.export.success"));
    } catch {
      toast.error(t("page.exportError"));
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteUserAccountAction();
      toast.success(t("gdpr.delete.success"));
      setDeleteOpen(false);
      await signOut({ callbackUrl: "/" });
    } catch {
      toast.error(t("page.deleteError"));
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <div className="px-1 pt-2">
        <h1
          className="font-display text-[clamp(34px,6vw,46px)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("title")}
        </h1>
        <p className="mt-1 text-ink-3">{t("page.subtitle")}</p>
      </div>

      {frame && <FrameSection frame={frame} />}

      <Link
        href="/dashboard/settings/social"
        data-reveal=""
        className="flex items-center justify-between gap-4 rounded-[28px] bg-paper-2 px-6 py-5 shadow-[var(--shadow)] transition-colors hover:bg-paper-3"
      >
        <span>
          <span className="block font-medium text-ink">
            {t("social.title")}
          </span>
          <span className="block text-[13px] text-ink-3">
            {t("social.description")}
          </span>
        </span>
        <span aria-hidden="true" className="text-ink-3">
          →
        </span>
      </Link>

      {petSettings && <PetSettings pet={petSettings.pet} />}

      <Section id="settings-privacy" label={t("page.privacyTitle")}>
        <label
          htmlFor="show-profit"
          className="flex cursor-pointer items-center justify-between gap-4 py-4"
        >
          <span>
            <span className="block font-medium text-ink">
              {t("profitVisibility.label")}
            </span>
            <span className="block text-[13px] text-ink-3">
              {t("profitVisibility.description")}
            </span>
          </span>
          <Switch
            id="show-profit"
            checked={showProfitOnHome}
            onCheckedChange={handleToggle}
            disabled={loading}
          />
        </label>
      </Section>

      <Section id="settings-data" label={t("page.dataTitle")}>
        <SettingRow
          title={t("page.exportTitle")}
          description={t("page.exportDesc")}
          action={
            <button
              type="button"
              onClick={handleExportData}
              disabled={exporting || loading}
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-paper-3 px-4 text-[14px] text-ink transition-colors hover:bg-paper-4 disabled:opacity-50 cursor-pointer"
            >
              <Download className="size-3.5" />
              {exporting ? t("gdpr.export.loading") : t("page.exportButton")}
            </button>
          }
        />
        <SettingRow
          danger
          title={t("page.deleteTitle")}
          description={t("page.deleteDesc")}
          action={
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              disabled={deleting || loading}
              className="inline-flex h-11 items-center gap-1.5 rounded-full border-[1.5px] border-danger bg-transparent px-4 text-[14px] text-danger transition-colors hover:bg-danger/10 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="size-3.5" />
              {t("page.deleteButton")}
            </button>
          }
        />
      </Section>

      {/* Delete confirmation dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-[18px] font-medium text-danger flex items-center gap-2">
              <ShieldAlert className="w-5 h-5" />
              {t("gdpr.delete.dialog.title")}
            </DialogTitle>
            <DialogDescription className="text-[13px] text-ink-3 leading-relaxed">
              {t("gdpr.delete.dialog.description")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteOpen(false)}
              className="h-11 rounded-full px-5 text-[13px]"
            >
              {t("gdpr.delete.dialog.cancel")}
            </Button>
            <Button
              disabled={deleting}
              onClick={handleDeleteAccount}
              variant="destructive"
              className="h-11 rounded-full px-5 text-[13px]"
            >
              {deleting ? "…" : t("gdpr.delete.dialog.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
