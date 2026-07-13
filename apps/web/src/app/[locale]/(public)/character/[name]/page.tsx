import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProfilePageJsonLd } from "@/components/seo/profile-page-json-ld";
import { buildAlternates, SITE_URL } from "@/lib/seo";
import { getCharacterMeta } from "@/services/character/get-character-meta";
import CharacterProfileView from "@/views/character-profile";

interface CharacterPageProps {
  params: Promise<{ locale: string; name: string }>;
}

export async function generateMetadata({
  params,
}: CharacterPageProps): Promise<Metadata> {
  const { locale, name } = await params;
  const t = await getTranslations({ locale, namespace: "CharacterPage.meta" });
  const character = await getCharacterMeta(name);

  const alternates = buildAlternates(locale, `/character/${name}`);

  if (!character) {
    return {
      title: t("notFoundTitle"),
      alternates,
      robots: { index: false, follow: true },
    };
  }

  const title = t("title", {
    name: character.name,
    level: character.level,
    vocation: character.vocation ?? "",
    world: character.world,
  });
  const description = t("description", {
    name: character.name,
    level: character.level,
    vocation: character.vocation ?? "",
    world: character.world,
  });

  return {
    title,
    description,
    alternates,
    // Unverified characters may have thin/unreliable data — keep them out of
    // the index until verified (see .specs/features/seo-indexing/spec.md §7).
    robots: character.verified
      ? { index: true, follow: true }
      : { index: false, follow: true },
    openGraph: { type: "profile", title, description },
  };
}

export default async function CharacterProfile({ params }: CharacterPageProps) {
  const { locale, name } = await params;
  const character = await getCharacterMeta(name);

  return (
    <>
      <CharacterProfileView />
      {character?.verified && (
        <ProfilePageJsonLd
          name={character.name}
          level={character.level}
          vocation={character.vocation}
          world={character.world}
          url={`${SITE_URL}/${locale}/character/${name}`}
        />
      )}
    </>
  );
}
