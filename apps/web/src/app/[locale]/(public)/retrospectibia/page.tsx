import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { retrospectibiaNameSchema } from "@/app/schemas/retrospectibia";
import { RetrospectibiaSkeleton } from "@/components/retrospectibia/skeleton";
import { previewVersion, retrospectibiaUrls } from "@/lib/retrospectibia-urls";
import { buildLocalizedMetadata } from "@/lib/seo";
import RetrospectibiaView from "@/views/retrospectibia";

/** What Tibia allows in a name. The title prints it, so nothing else gets in. */
const TIBIA_NAME = /^[\p{L}\p{M}' .-]+$/u;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ name?: string | string[] }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const t = await getTranslations({
    locale,
    namespace: "Retrospectibia.meta",
  });

  // A shared story previews with the character's own card. It stays out of
  // search results: one page per typed name would be endless near-copies.
  const requested = retrospectibiaNameSchema.safeParse({ name: query.name });
  if (requested.success && TIBIA_NAME.test(requested.data.name)) {
    const { name } = requested.data;
    return buildLocalizedMetadata({
      locale,
      path: `/retrospectibia?name=${encodeURIComponent(name)}`,
      title: t("nameTitle", { name }),
      description: t("nameDescription", { name }),
      index: false,
      image: retrospectibiaUrls(name, locale, previewVersion()).wide,
    });
  }

  return buildLocalizedMetadata({
    locale,
    path: "/retrospectibia",
    title: t("title"),
    description: t("description"),
    image: `/api/og/retrospectibia?locale=${locale}`,
  });
}

export default async function RetrospectibiaPage() {
  const t = await getTranslations("Retrospectibia");
  return (
    <Suspense fallback={<RetrospectibiaSkeleton label={t("loading")} />}>
      <RetrospectibiaView />
    </Suspense>
  );
}
