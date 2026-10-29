type OnboardingFields = {
  onboardingStartedAt?: Date;
  onboardingDismissedAt?: Date | null;
};

/** The slice of Prisma the guide writes to. */
export type OnboardingDb = {
  user: {
    upsert(args: {
      where: { email: string };
      create: { email: string } & OnboardingFields;
      update: OnboardingFields;
    }): Promise<unknown>;
  };
};

type Dependencies = {
  db: OnboardingDb;
  /** The session email; null when signed out. */
  getEmail: () => Promise<string | null>;
  now: () => Date;
};

export type OnboardingActionResult = { ok: boolean };

/**
 * Writes behind the guide's buttons. They upsert by email because a new
 * account has no User row until it verifies a character.
 */
export function createOnboardingActions({ db, getEmail, now }: Dependencies) {
  const write = async (
    fields: (at: Date) => OnboardingFields,
  ): Promise<OnboardingActionResult> => {
    const email = await getEmail();
    if (!email) return { ok: false };
    try {
      const data = fields(now());
      await db.user.upsert({
        where: { email },
        create: { email, ...data },
        update: data,
      });
      return { ok: true };
    } catch (error) {
      console.error("Error saving onboarding state:", error);
      return { ok: false };
    }
  };

  return {
    /** The welcome was closed; from now on only the checklist shows. */
    start: () => write((at) => ({ onboardingStartedAt: at })),
    /** Finished or skipped. */
    dismiss: () => write((at) => ({ onboardingDismissedAt: at })),
    /** Back from the dashboard header: checklist again, no welcome. */
    reopen: () =>
      write((at) => ({ onboardingStartedAt: at, onboardingDismissedAt: null })),
  };
}
