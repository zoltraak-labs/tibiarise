import type { Metadata } from "next";
import { accountTitle } from "@/services/account/account-title";
import { getAccountOverview } from "@/services/account/get-account-overview";
import { DashboardView } from "@/views/dashboard/dashboard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("overview") };
}

export default async function Page() {
  const overview = await getAccountOverview();

  return <DashboardView overview={overview} />;
}
