import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FollowListPage } from "@/components/social/follow-list-page";
import { prisma } from "@/lib/db";
import { buildLocalizedMetadata } from "@/lib/seo";

interface PageProps {
  params: Promise<{ locale: string; name: string }>;
}

const path = (name: string) =>
  `/character/${encodeURIComponent(name)}/seguidores`;

async function findCharacter(name: string) {
  return prisma.character.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: { id: true, name: true },
  });
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale, name } = await params;
  const requested = decodeURIComponent(name);
  const t = await getTranslations({ locale, namespace: "Social.list" });
  const character = await findCharacter(requested);
  const display = character?.name ?? requested;
  return buildLocalizedMetadata({
    locale,
    path: path(display),
    title: t("meta.followers", { name: display }),
    description: t("meta.description", { name: display }),
    index: false,
  });
}

export default async function Page({ params }: PageProps) {
  const { locale, name } = await params;
  setRequestLocale(locale);
  const requested = decodeURIComponent(name);
  const character = await findCharacter(requested);
  if (!character) notFound();
  if (requested !== character.name) {
    permanentRedirect(`/${locale}${path(character.name)}`);
  }
  return (
    <FollowListPage
      locale={locale}
      name={character.name}
      characterId={character.id}
      kind="followers"
    />
  );
}
