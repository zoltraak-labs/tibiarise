"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import {
  dismissOnboardingAction,
  reopenOnboardingAction,
  startOnboardingAction,
} from "@/app/actions/onboarding";
import {
  getOnboardingView,
  type OnboardingState,
} from "@/domains/onboarding/onboarding";
import type { OnboardingActionResult } from "@/domains/onboarding/onboarding-actions";
import { track } from "@/lib/analytics";

/**
 * The guide's state on the overview. Buttons update it at once and save in
 * the background; a failed save keeps the change for this visit and says so.
 */
export function useOnboarding(initial: OnboardingState) {
  const t = useTranslations("Dashboard.Onboarding");
  const [flags, setFlags] = useState({
    started: initial.started,
    dismissed: initial.dismissed,
  });

  const save = async (
    next: typeof flags,
    action: () => Promise<OnboardingActionResult>,
  ) => {
    setFlags(next);
    const result = await action().catch(() => ({ ok: false }));
    if (!result.ok) toast.error(t("saveFailed"));
  };

  return {
    view: getOnboardingView({ ...flags, progress: initial.progress }),
    start: () => save({ ...flags, started: true }, startOnboardingAction),
    dismiss: (how: "completed" | "skipped") => {
      track(
        how === "completed" ? "onboarding_completed" : "onboarding_skipped",
      );
      return save({ ...flags, dismissed: true }, dismissOnboardingAction);
    },
    reopen: () =>
      save({ started: true, dismissed: false }, reopenOnboardingAction),
  };
}
