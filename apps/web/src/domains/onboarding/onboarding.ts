/**
 * The first-run guide on the account overview: a welcome dialog shown once,
 * then a checklist that leads to a verified character and what it unlocks.
 * Steps tick from the account's data, never from clicks.
 */

export const ONBOARDING_STEPS = [
  "verify",
  "companion",
  "overlay",
  "party",
  "profit",
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

/** Whether the account has done each step, read from its data. */
export type OnboardingProgress = Record<OnboardingStepId, boolean>;

export interface OnboardingState {
  /** The user closed the welcome at least once (`User.onboardingStartedAt`). */
  started: boolean;
  /** The user finished or skipped the guide (`User.onboardingDismissedAt`). */
  dismissed: boolean;
  progress: OnboardingProgress;
}

export interface OnboardingStep {
  id: OnboardingStepId;
  done: boolean;
  /** Needs a verified character first. */
  locked: boolean;
  /** The step the guide points to now. */
  current: boolean;
}

export interface OnboardingView {
  showWelcome: boolean;
  showChecklist: boolean;
  steps: OnboardingStep[];
  completed: number;
  total: number;
  /** The guide can be closed as finished, not just skipped. */
  canFinish: boolean;
}

export function getOnboardingView({
  started,
  dismissed,
  progress,
}: OnboardingState): OnboardingView {
  const verified = progress.verify;

  // Every other step needs a verified character: Companion events, parties,
  // the overlay and profit all read only the user's verified characters.
  const steps = ONBOARDING_STEPS.map((id) => {
    const locked = id !== "verify" && !verified;
    return { id, done: !locked && progress[id], locked, current: false };
  });
  const current = steps.find((step) => !step.done && !step.locked);
  if (current) current.current = true;

  return {
    // An account that verified before the guide existed never gets it
    // unasked; it can still reopen it from the dashboard.
    showWelcome: !dismissed && !started && !verified,
    showChecklist: !dismissed && (started || !verified),
    steps,
    completed: steps.filter((step) => step.done).length,
    total: steps.length,
    canFinish: verified,
  };
}
