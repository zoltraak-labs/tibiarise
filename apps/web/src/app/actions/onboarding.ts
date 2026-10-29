"use server";

import { auth } from "@/auth";
import {
  createOnboardingActions,
  type OnboardingActionResult,
} from "@/domains/onboarding/onboarding-actions";
import { prisma } from "@/lib/db";

const actions = createOnboardingActions({
  db: prisma,
  getEmail: async () => (await auth())?.user?.email ?? null,
  now: () => new Date(),
});

export async function startOnboardingAction(): Promise<OnboardingActionResult> {
  return actions.start();
}

export async function dismissOnboardingAction(): Promise<OnboardingActionResult> {
  return actions.dismiss();
}

export async function reopenOnboardingAction(): Promise<OnboardingActionResult> {
  return actions.reopen();
}
