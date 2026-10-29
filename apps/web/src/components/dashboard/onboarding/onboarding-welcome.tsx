"use client";

import { CheckIcon } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { cn } from "@/lib/utils";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_BUTTON } from "./buttons";

const UNLOCKS = ["xp", "companion", "tools"] as const;

interface OnboardingWelcomeProps {
  open: boolean;
  /** Closed without skipping: the checklist takes over. */
  onStart: () => void;
  onVerify: () => void;
  onSkip: () => void;
  /** After the dialog has closed and released focus. */
  onClosed: () => void;
}

/** Shown once to an account with no verified character. */
export function OnboardingWelcome({
  open,
  onStart,
  onVerify,
  onSkip,
  onClosed,
}: OnboardingWelcomeProps) {
  const t = useTranslations("Dashboard.Onboarding.welcome");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onStart();
      }}
    >
      <DialogContent
        closeLabel={t("close")}
        // Nothing opened this dialog, so there is no trigger to return focus
        // to; the overview decides where it goes.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[520px]"
      >
        <DialogHeader className="pr-10 text-left sm:text-left">
          <p className="text-[13px] font-medium text-brand-text">
            {t("eyebrow")}
          </p>
          <DialogTitle
            className="font-display text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink"
            style={DISPLAY_FONT}
          >
            {t("title")}
          </DialogTitle>
          <DialogDescription className="text-[14px] text-ink-2">
            {t("body")}
          </DialogDescription>
        </DialogHeader>

        <section
          aria-labelledby="onboarding-unlocks"
          className="rounded-[20px] bg-paper-3 p-4"
        >
          <h3
            id="onboarding-unlocks"
            className="text-[14px] font-semibold text-ink"
          >
            {t("whyTitle")}
          </h3>
          <ul className="mt-2.5 flex flex-col gap-2">
            {UNLOCKS.map((key) => (
              <li
                key={key}
                className="flex items-start gap-2.5 text-[14px] text-ink"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-text"
                >
                  <CheckIcon className="size-3" weight="bold" />
                </span>
                {t(`why.${key}`)}
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onVerify}
            className={cn(PRIMARY_BUTTON, "w-full")}
          >
            {t("verify")}
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={onSkip} className={TEXT_BUTTON}>
              {t("skip")}
            </button>
            <button
              type="button"
              onClick={onStart}
              className={SECONDARY_BUTTON}
            >
              {t("later")}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
