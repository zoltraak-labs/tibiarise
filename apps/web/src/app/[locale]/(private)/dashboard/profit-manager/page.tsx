import type { Metadata } from "next";
import { accountTitle } from "@/services/account/account-title";
import { ProfitManagerView } from "@/views/dashboard/profit-manager";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("profit") };
}

export default function Page() {
  return <ProfitManagerView />;
}
