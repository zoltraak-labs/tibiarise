import type { Metadata } from "next";
import { after } from "next/server";
import { getSessionUserId } from "@/lib/session-user";
import { accountTitle } from "@/services/account/account-title";
import { getAccountOverview } from "@/services/account/get-account-overview";
import { refreshDashboardLevel } from "@/services/account/refresh-dashboard-level";
import { DashboardView } from "@/views/dashboard/dashboard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("overview") };
}

export default async function Page() {
  // Start session access during rendering. Only the background task waits for it.
  const sessionUserId = getSessionUserId().catch(() => null);
  after(async () => {
    const userId = await sessionUserId;
    if (userId) await refreshDashboardLevel(userId);
  });

  const overview = await getAccountOverview();
  return <DashboardView overview={overview} />;
}
