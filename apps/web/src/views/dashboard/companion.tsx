"use client";

import { useFormatter, useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { COMPANION_DOWNLOAD_URL } from "@/lib/companion-download";
import { cn } from "@/lib/utils";
import {
  companionErrorKey,
  useCompanionDevices,
  useConfirmCompanionCode,
  useRevokeCompanionDevice,
} from "@/queries/companion.queries";

const CARD = "rounded-[32px] bg-paper-2 shadow-[var(--shadow)]";
const ONLINE_WINDOW_MS = 5 * 60 * 1000;

/** Minha conta › Companion: connect the desktop app and manage devices. */
export function CompanionView({ children }: { children?: React.ReactNode }) {
  const t = useTranslations("Dashboard.Companion");
  const format = useFormatter();
  const [code, setCode] = useState("");
  const devices = useCompanionDevices();
  const confirm = useConfirmCompanionCode();
  const revoke = useRevokeCompanionDevice();
  const downloadUrl = COMPANION_DOWNLOAD_URL;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    confirm.mutate(code, {
      onSuccess: () => {
        setCode("");
        toast.success(t("connected"));
      },
      onError: (error) => toast.error(t(`errors.${companionErrorKey(error)}`)),
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <section
        aria-labelledby="companion-title"
        className={cn(
          CARD,
          "relative flex flex-wrap items-center gap-6 overflow-hidden p-6 sm:p-8",
        )}
        style={{
          backgroundImage:
            "radial-gradient(80% 120% at 100% 0%, color-mix(in srgb, var(--brand) 16%, transparent), transparent 60%)",
        }}
      >
        <div className="min-w-0 flex-[999_1_460px]">
          <span className="rounded-full bg-brand-tint px-2.5 py-1 text-[13px] text-brand-text">
            {t("badge")}
          </span>
          <h1
            id="companion-title"
            className="mt-2.5 font-display text-[clamp(32px,5vw,44px)] font-semibold leading-[1.05] tracking-[-0.025em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("title")}
          </h1>
          <p className="mt-2 max-w-[560px] text-ink-3">{t("intro")}</p>
        </div>
        <div className="flex flex-[1_1_260px] flex-col items-start gap-2">
          {downloadUrl ? (
            <a
              href={downloadUrl}
              className="inline-flex h-12 items-center rounded-full bg-brand px-6 text-[14px] font-semibold text-[#0D0E10] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {t("download")}
            </a>
          ) : (
            <span className="inline-flex h-12 items-center rounded-full bg-paper-3 px-6 text-[14px] text-ink-3">
              {t("downloadSoon")}
            </span>
          )}
          <span className="text-[12px] text-ink-3">{t("platforms")}</span>
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[1.3_1_480px] flex-col gap-4">
          <section
            aria-labelledby="companion-connect"
            className={cn(CARD, "flex flex-col gap-3.5 p-6")}
          >
            <h2
              id="companion-connect"
              className="text-[18px] font-semibold tracking-[-0.02em] text-ink"
            >
              {t("connectTitle")}
            </h2>
            <form
              onSubmit={submit}
              className="flex flex-wrap items-center gap-2 rounded-full bg-paper-3 p-1.5"
            >
              <label htmlFor="companion-code" className="sr-only">
                {t("codeLabel")}
              </label>
              <input
                id="companion-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="XXXX-XXXX"
                autoComplete="off"
                spellCheck={false}
                maxLength={12}
                className="h-11 min-w-0 flex-[1_1_180px] bg-transparent px-3.5 font-mono text-[20px] tracking-[0.08em] text-ink uppercase outline-none placeholder:text-ink-4"
              />
              <button
                type="submit"
                disabled={confirm.isPending || code.trim().length < 8}
                className="h-11 cursor-pointer rounded-full bg-brand px-5 text-[14px] font-semibold text-[#0D0E10] disabled:opacity-50"
              >
                {t("confirm")}
              </button>
            </form>
            <p className="text-[13px] text-ink-3">{t("connectHint")}</p>
          </section>

          <section
            aria-labelledby="companion-devices"
            className={cn(CARD, "flex flex-col gap-2 p-6")}
          >
            <h2
              id="companion-devices"
              className="mb-1 text-[18px] font-semibold tracking-[-0.02em] text-ink"
            >
              {t("devicesTitle")}
            </h2>
            {devices.data?.length === 0 && (
              <p className="text-[13px] text-ink-3">{t("noDevices")}</p>
            )}
            {devices.data?.map((device) => {
              const lastSeen = device.lastSeenAt
                ? new Date(device.lastSeenAt)
                : null;
              const online =
                lastSeen !== null &&
                Date.now() - lastSeen.getTime() < ONLINE_WINDOW_MS;
              return (
                <div
                  key={device.id}
                  className="flex flex-wrap items-center gap-3 rounded-[20px] bg-paper-3 px-3.5 py-3"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2.5 rounded-full",
                      online ? "bg-[#3CCB7F]" : "bg-ink-4",
                    )}
                  />
                  <span className="min-w-0 flex-[1_1_180px]">
                    <span className="block font-medium text-ink">
                      {t("deviceName")}
                    </span>
                    <span className="block text-[12px] text-ink-3">
                      {lastSeen
                        ? online
                          ? t("onlineNow")
                          : t("lastSeen", {
                              when: format.relativeTime(lastSeen),
                            })
                        : t("neverSeen")}
                      {device.appVersion ? ` · v${device.appVersion}` : ""}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      revoke.mutate(device.id, {
                        onSuccess: () => toast.success(t("disconnected")),
                        onError: () => toast.error(t("errors.failed")),
                      })
                    }
                    disabled={revoke.isPending}
                    className="h-11 cursor-pointer rounded-full border-[1.5px] border-terra px-4 text-[13px] text-terra disabled:opacity-50 sm:h-9"
                  >
                    {t("disconnect")}
                  </button>
                </div>
              );
            })}
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-4">
          {children}
        </div>
      </div>
    </div>
  );
}
