"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import { cn } from "@/lib/utils";

const STEPS = ["firstStep", "secondStep", "thirdStep"] as const;

export const StepIndicator = ({
  verificationState,
}: {
  verificationState: { currentStep: number };
}) => {
  const t = useTranslations("Dashboard.VerifyCharacterPage");
  const current = verificationState.currentStep;

  return (
    <ol className="flex items-center gap-2">
      {STEPS.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <Fragment key={step}>
            {index > 0 && (
              <li
                aria-hidden="true"
                className={cn(
                  "h-1 min-w-4 flex-1 rounded-full",
                  index <= current ? "bg-brand" : "bg-paper-4",
                )}
              />
            )}
            <li
              aria-current={active ? "step" : undefined}
              className="flex shrink-0 items-center gap-2"
            >
              <span
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-full text-[13px] font-semibold",
                  done || active
                    ? "bg-brand text-[#0d0e10]"
                    : "bg-paper-3 text-ink-2",
                )}
              >
                {done ? (
                  <CheckIcon size={14} weight="bold" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  "text-[13px] whitespace-nowrap",
                  active
                    ? "font-medium text-ink"
                    : "sr-only text-ink-2 sm:not-sr-only",
                )}
              >
                {t(`stepsLabels.${step}`)}
              </span>
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
};
