import type { Metadata } from "next";
import { cookies } from "next/headers";
import { after } from "next/server";
import { auth } from "@/auth";
import { isPersonalDashboardOn } from "@/domains/dashboard/flag";
import { SELECTED_CHARACTER_COOKIE } from "@/domains/dashboard/selection";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { getSessionUserId } from "@/lib/session-user";
import { accountTitle } from "@/services/account/account-title";
import {
  getAccountOverview,
  getOnboardingState,
} from "@/services/account/get-account-overview";
import { refreshDashboardLevel } from "@/services/account/refresh-dashboard-level";
import { getPersonalDashboard } from "@/services/dashboard/get-personal-dashboard";
import { AccountError } from "@/views/dashboard/account-error";
import { DashboardView } from "@/views/dashboard/dashboard";
import { PersonalDashboardView } from "@/views/dashboard/personal-dashboard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("overview") };
}

export default async function Page() {
  // Start session access during rendering. Only the background task waits for it.
  const sessionUserId = getSessionUserId().catch(() => null);
  const selectedId = cookies().then(
    (jar) => jar.get(SELECTED_CHARACTER_COOKIE)?.value ?? null,
  );
  const session = await auth();
  const email = session?.user?.email;
  const personal = email
    ? await isPersonalDashboardOn(email, await sessionUserId)
    : false;
  // The new page looks up the character it shows, the old one the first card.
  let shownId: string | null = null;
  let content: React.ReactNode = null;

  after(async () => {
    const userId = await sessionUserId;
    if (userId) await refreshDashboardLevel(userId, shownId);
  });

  const userId = await sessionUserId;
  if (personal && email && userId) {
    const riselings = isRiselingsEnabled();
    try {
      const data = await getPersonalDashboard({
        userId,
        email,
        riselings,
        selectedId: await selectedId,
      });
      if (data) {
        shownId = data.character.id;
        content = (
          <PersonalDashboardView
            data={data}
            guide={{
              onboarding: await getOnboardingState(userId),
              pet: data.pet,
              riselings,
            }}
          />
        );
      }
    } catch (error) {
      console.error("Personal dashboard failed", error);
      return <AccountError />;
    }
  }

  // Without a verified character the current onboarding is the page.
  return content ?? <DashboardView overview={await getAccountOverview()} />;
}
