import type { Metadata } from "next";
import { after } from "next/server";
import { accountTitle } from "@/services/account/account-title";
import { getAccountOverview } from "@/services/account/get-account-overview";
import { refreshDashboardLevel } from "@/services/account/refresh-dashboard-level";
import { DashboardView } from "@/views/dashboard/dashboard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("overview") };
}

export default async function Page() {
  const overview = await getAccountOverview((userId) =>
    after(() => refreshDashboardLevel(userId)),
  );

  return <DashboardView overview={overview} />;
}
