import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { AchievementsPage } from "@/components/achievements/achievements-page";
import { prisma } from "@/lib/db";
import { buildLocalizedMetadata } from "@/lib/seo";
import { getAchievementRarity } from "@/services/character/get-achievement-rarity";
import { getCharacterProfile } from "@/services/character/get-character-profile";

interface PageProps {
  params: Promise<{ locale: string; name: string }>;
}

const path = (name: string) =>
  `/character/${encodeURIComponent(name)}/conquistas`;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale, name } = await params;
  const requested = decodeURIComponent(name);
  const t = await getTranslations({
    locale,
    namespace: "AchievementsPage.meta",
  });
  const profile = await getCharacterProfile(requested);
  const title = t("title", { name: profile?.character.name ?? requested });
  return buildLocalizedMetadata({
    locale,
    path: path(profile?.character.name ?? requested),
    title,
    description: t("description", {
      name: profile?.character.name ?? requested,
    }),
    index: false,
  });
}

export default async function CharacterAchievementsPage({ params }: PageProps) {
  const { locale, name } = await params;
  const requested = decodeURIComponent(name);
  const profile = await getCharacterProfile(requested);
  if (!profile) notFound();
  if (requested !== profile.character.name) {
    permanentRedirect(`/${locale}${path(profile.character.name)}`);
  }

  // Only the verified owner can pin achievements to the profile.
  let owner: { characterId: string } | null = null;
  const session = await auth();
  if (session?.user?.email && profile.character.isVerified) {
    const row = await prisma.character.findFirst({
      where: { name: profile.character.name, verified: true },
      select: { id: true, user: { select: { email: true } } },
    });
    if (row?.user?.email === session.user.email)
      owner = { characterId: row.id };
  }

  const rarity = await getAchievementRarity().catch(() => ({
    badges: {},
    frames: {},
  }));

  return <AchievementsPage data={profile} rarity={rarity} owner={owner} />;
}
