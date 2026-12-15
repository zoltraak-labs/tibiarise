import { getTranslations } from "next-intl/server";
import { RetrospectibiaSkeleton } from "@/components/retrospectibia/skeleton";

export default async function RetrospectibiaLoading() {
  const t = await getTranslations("Retrospectibia");
  return <RetrospectibiaSkeleton label={t("loading")} />;
}
