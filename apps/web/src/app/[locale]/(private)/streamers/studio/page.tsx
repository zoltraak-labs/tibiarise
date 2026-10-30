import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getUserCharacters } from "@/app/actions/dashboard";
import { StreamersStudioView } from "@/views/streamers/studio";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Overlay");
  return { title: t("builderTitle") };
}

export default async function StreamersStudioPage() {
  const characters = await getUserCharacters();
  return <StreamersStudioView characters={characters} />;
}
