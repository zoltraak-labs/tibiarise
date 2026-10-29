import type { Metadata } from "next";
import { accountTitle } from "@/services/account/account-title";
import { CharactersView } from "@/views/dashboard/characters";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("characters") };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ verify?: string }>;
}) {
  // The onboarding guide links here with ?verify=1 to open the dialog.
  const { verify } = await searchParams;
  return <CharactersView openVerify={verify === "1"} />;
}
