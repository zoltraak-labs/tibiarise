"use client";

import { CheckIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { ProgressBar } from "@tibiarise/ui";
import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import type { ComponentProps, Ref } from "react";
import type {
  OnboardingStep,
  OnboardingStepId,
  OnboardingView,
} from "@/domains/onboarding/onboarding";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { PRIMARY_BUTTON, RAISED_BUTTON, TEXT_BUTTON } from "./buttons";

type Href = ComponentProps<typeof Link>["href"];

/** `?verify=1` opens the verification dialog on the characters page. */
export const VERIFY_HREF = {
  pathname: "/dashboard/characters",
  query: { verify: "1" },
} satisfies Href;

const STEP_HREF: Record<OnboardingStepId, Href> = {
  verify: VERIFY_HREF,
  companion: "/dashboard/companion",
  overlay: "/streamers/studio",
  party: "/dashboard/party",
  profit: "/dashboard/profit-manager",
};

function StepMarker({ step, index }: { step: OnboardingStep; index: number }) {
  const t = useTranslations("Dashboard.Onboarding.checklist");

  return (
    <span
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-colors duration-300 motion-reduce:transition-none",
        step.done && "bg-brand text-[#0d0e10]",
        step.current && "bg-brand text-[#0d0e10]",
        step.locked && "bg-paper-2 text-ink-3",
        !step.done && !step.current && !step.locked && "bg-paper-2 text-ink-2",
      )}
    >
      {step.done ? (
        <>
          <CheckIcon className="size-3.5" weight="bold" aria-hidden="true" />
          <span className="sr-only">{t("done")}</span>
        </>
      ) : step.locked ? (
        <LockSimpleIcon className="size-3.5" aria-hidden="true" />
      ) : (
        <span aria-hidden="true">{index + 1}</span>
      )}
    </span>
  );
}

interface OnboardingChecklistProps {
  view: OnboardingView;
  onSkip: () => void;
  onFinish: () => void;
  /** Receives focus when the guide is reopened. */
  headingRef?: Ref<HTMLHeadingElement>;
  /** Riselings are on: each step also says what the pet gains. */
  riselings?: boolean;
  petName?: string;
}

/** The guide on the overview: verify first, then what verification unlocks. */
export function OnboardingChecklist({
  view,
  onSkip,
  onFinish,
  headingRef,
  riselings = false,
  petName,
}: OnboardingChecklistProps) {
  const t = useTranslations("Dashboard.Onboarding.checklist");
  const tp = useTranslations("Riselings");
  const reduceMotion = useReducedMotion();
  const allDone = view.completed === view.total;

  return (
    <motion.section
      aria-labelledby="onboarding-title"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
      transition={{ duration: reduceMotion ? 0 : 0.25, ease: "easeOut" }}
      className="flex flex-col gap-4 rounded-[32px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2
            id="onboarding-title"
            ref={headingRef}
            tabIndex={-1}
            className="text-lg font-semibold tracking-[-0.02em] text-ink outline-none"
          >
            {t("title")}
          </h2>
          <p className="text-[13px] text-ink-2" aria-live="polite">
            {t("progress", { completed: view.completed, total: view.total })}
          </p>
        </div>
        {view.canFinish ? (
          <button type="button" onClick={onFinish} className={RAISED_BUTTON}>
            {t("finish")}
          </button>
        ) : (
          <button type="button" onClick={onSkip} className={TEXT_BUTTON}>
            {t("skip")}
          </button>
        )}
      </div>

      <ProgressBar
        value={view.completed / view.total}
        segments={view.total}
        label={t("progressLabel")}
        color="var(--brand)"
      />

      {allDone && (
        <p role="status" className="text-[14px] font-medium text-brand-text">
          {t("allDone")}
        </p>
      )}

      <ol className="flex flex-col gap-2">
        {view.steps.map((step, index) => (
          <li
            key={step.id}
            aria-current={step.current ? "step" : undefined}
            className={cn(
              "flex flex-col gap-3 rounded-[20px] p-4 sm:flex-row sm:items-center sm:gap-4",
              step.current ? "bg-brand-tint" : "bg-paper-3",
            )}
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <StepMarker step={step} index={index} />
              <div className="min-w-0 pt-0.5">
                <h3
                  className={cn(
                    "text-[15px] font-medium",
                    step.done || step.locked ? "text-ink-2" : "text-ink",
                  )}
                >
                  {t(`steps.${step.id}.title`)}
                </h3>
                {!step.done && (
                  <p className="mt-0.5 text-[13px] text-ink-2">
                    {t(`steps.${step.id}.body`)}
                  </p>
                )}
                {riselings && (step.id !== "verify" || step.done) && (
                  <p className="mt-0.5 text-[12px] text-brand-text">
                    {tp(`dashboard.reward.${step.id}`, {
                      name: petName ?? tp("dashboard.petFallback"),
                    })}
                  </p>
                )}
                {step.locked && (
                  <p className="mt-1.5 text-[12px] font-medium text-ink-2">
                    {t("locked")}
                  </p>
                )}
              </div>
            </div>
            {!step.locked && !step.done && (
              <Link
                href={STEP_HREF[step.id]}
                className={cn(
                  step.current ? PRIMARY_BUTTON : RAISED_BUTTON,
                  "ml-10 shrink-0 self-start sm:ml-0 sm:self-auto",
                )}
              >
                {t(`steps.${step.id}.cta`)}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </motion.section>
  );
}
