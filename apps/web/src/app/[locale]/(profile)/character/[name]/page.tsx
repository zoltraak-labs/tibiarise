import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProfilePageJsonLd } from "@/components/seo/profile-page-json-ld";
import {
  characterMetaStats,
  hasActivityForMeta,
} from "@/domains/character-meta";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { getProfilePet } from "@/domains/pet/pet-state";
import { prisma } from "@/lib/db";
import { type AppLocale, formatCompact } from "@/lib/format";
import { buildLocalizedMetadata, SITE_URL } from "@/lib/seo";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import CharacterProfileView from "@/views/character-profile";

interface CharacterPageProps {
  params: Promise<{ locale: string; name: string }>;
}

// A day: crawlers walk ~450K character URLs, and each regeneration is an ISR
// write. The cron expires a profile as soon as the seed changes it (POST
// /api/revalidate/characters), so the long window does not serve stale data.
export const revalidate = 86400;

// No names are prebuilt, but exporting this makes the route ISR: each name
// renders once, then the CDN serves it until revalidate. Without it Next
// renders the page on every request and the revalidate above does nothing.
export function generateStaticParams() {
  return [];
}

function characterPath(name: string): string {
  return `/character/${encodeURIComponent(name)}`;
}

export async function generateMetadata({
  params,
}: CharacterPageProps): Promise<Metadata> {
  const { locale, name } = await params;
  const requestedName = decodeURIComponent(name);
  const t = await getTranslations({ locale, namespace: "CharacterPage.meta" });
  const profile = await getCharacterProfile(requestedName);

  if (!profile) {
    return buildLocalizedMetadata({
      locale,
      path: `/character/${name}`,
      title: t("notFoundTitle"),
      description: t("notFoundTitle"),
      index: false,
    });
  }

  const { character } = profile;
  const title = t("title", {
    name: character.name,
    level: character.level,
    vocation: character.vocation ?? "",
    world: character.world,
  });
  // Lead the snippet with figures only TibiaRise has when there are any.
  const stats = characterMetaStats(
    profile.experienceTable,
    profile.bestDayEver,
  );
  const facts = {
    name: character.name,
    level: character.level,
    vocation: character.vocation ?? "",
    world: character.world,
  };
  const compact = (value: number) => formatCompact(value, locale as AppLocale);
  const description = hasActivityForMeta(stats)
    ? stats.bestDayXp
      ? t("descriptionActive", {
          ...facts,
          xp: compact(stats.recentXp),
          days: stats.recentDays,
          best: compact(stats.bestDayXp),
        })
      : t("descriptionActiveNoBest", {
          ...facts,
          xp: compact(stats.recentXp),
          days: stats.recentDays,
        })
    : t("description", facts);

  return buildLocalizedMetadata({
    locale,
    path: characterPath(character.name),
    title,
    description,
    index: profile.indexEligible,
    openGraphType: "profile",
    image: `/api/og/levelup/${encodeURIComponent(character.name)}?locale=${locale}`,
  });
}

export default async function CharacterProfile({ params }: CharacterPageProps) {
  const { locale, name } = await params;
  setRequestLocale(locale);
  const requestedName = decodeURIComponent(name);
  const profile = await getCharacterProfile(requestedName);

  if (!profile) notFound();

  const { character } = profile;
  if (requestedName !== character.name) {
    permanentRedirect(`/${locale}${characterPath(character.name)}`);
  }

  const pet = isRiselingsEnabled()
    ? await getProfilePet(prisma, character.name).catch(() => null)
    : null;

  const canonicalUrl = `${SITE_URL}/${locale}${characterPath(character.name)}`;

  return (
    <>
      <CharacterProfileView
        name={character.name}
        initialData={profile}
        pet={pet}
      />
      {profile.indexEligible && (
        <ProfilePageJsonLd
          name={character.name}
          level={character.level}
          vocation={character.vocation}
          world={character.world}
          url={canonicalUrl}
          progressionDays={profile.pagination.total}
          recentExperience={profile.experienceTable.reduce(
            (total, day) => total + day.experience,
            0,
          )}
        />
      )}
    </>
  );
}
