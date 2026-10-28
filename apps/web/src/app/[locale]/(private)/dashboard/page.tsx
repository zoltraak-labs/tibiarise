import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getUserCharacters } from "@/app/actions/dashboard";
import { DashboardView } from "@/views/dashboard/dashboard";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.Account");
  return { title: `${t("overview")} · TibiaRise` };
}

export default async function Page() {
  const characters = await getUserCharacters();

  return <DashboardView characters={characters} />;
}
