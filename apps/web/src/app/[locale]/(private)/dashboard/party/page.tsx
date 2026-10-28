import type { Metadata } from "next";
import { accountTitle } from "@/services/account/account-title";
import { PartyListView } from "@/views/dashboard/party-list";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("parties") };
}

export default function Page() {
  return <PartyListView />;
}
