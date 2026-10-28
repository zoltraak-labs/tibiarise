import type { Metadata } from "next";
import { getUserCharacters } from "@/app/actions/dashboard";
import { accountTitle } from "@/services/account/account-title";
import { OverlayView } from "@/views/dashboard/overlay";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("overlay") };
}

export default async function OverlayPage() {
  const characters = await getUserCharacters();
  return <OverlayView characters={characters} />;
}
