import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { retrospectibiaNameSchema } from "@/app/schemas/retrospectibia";
import {
  BADGE_NAMES,
  renderCard,
  TIER_NAMES,
} from "@/components/retrospectibia/story-copy";
import { nameFromRiseCardSlug } from "@/domains/rise-card";
import { loadKnownNames } from "@/services/retrospectibia/known-names";
import { loadRetrospective } from "@/services/retrospectibia/load-retrospective";
import { loadWorldYear } from "@/services/retrospectibia/world-year";
import { loadAlloFonts as loadShareFonts } from "../../_lib/fonts";
import { RetrospectibiaImage } from "../../_lib/retrospectibia-image";
import { resolveShareLocale } from "../../_lib/share-card";

const SIZES = {
  wide: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 },
} as const;

/**
 * Share image of one story: 1200×630 for link previews, `?format=story` for
 * 1080×1920. Always built as an anonymous viewer, so a cached image can never
 * carry the owner's private numbers. Without a name, or without data, it is
 * the generic cover: a preview should not break over a typo.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ name?: string[] }> },
) {
  const { name } = await params;
  const locale = resolveShareLocale(request);
  const format =
    new URL(request.url).searchParams.get("format") === "story"
      ? "story"
      : "wide";
  const parsed = retrospectibiaNameSchema.safeParse({
    name: name?.[0] ? nameFromRiseCardSlug(name[0]) : "",
  });
  const [t, badges, tiers, fonts, result] = await Promise.all([
    getTranslations({ locale, namespace: "Retrospectibia" }),
    getTranslations({
      locale,
      namespace: BADGE_NAMES,
    }),
    getTranslations({ locale, namespace: TIER_NAMES }),
    loadShareFonts(),
    parsed.success
      ? loadRetrospective(parsed.data.name, {
          viewerUserId: null,
          worldYear: loadWorldYear,
          knownNames: loadKnownNames,
        })
      : null,
  ]);

  const story = result?.status === "ready" ? result : null;
  const copyOf = (id: "summary" | "persona") => {
    const card = story?.cards.find((item) => item.id === id);
    return story && card
      ? renderCard(card, {
          t: t as never,
          locale,
          name: story.character.name,
          world: story.character.world,
          badgeName: (badge) => badges(badge as never),
          tierName: (tier) => tiers(tier as never),
        })
      : null;
  };
  const months = story?.cards.find((item) => item.id === "months");

  return new ImageResponse(
    <RetrospectibiaImage
      format={format}
      kicker={t("cards.intro.kicker")}
      title={story?.character.name ?? "Retrospectibia"}
      subtitle={
        story
          ? [story.character.vocation, story.character.world]
              .filter(Boolean)
              .join(" · ")
          : t("entry.subtitle")
      }
      persona={copyOf("persona")}
      stats={copyOf("summary")?.stats ?? []}
      months={months?.id === "months" ? months : null}
      callout={t("share.callout")}
    />,
    {
      ...SIZES[format],
      fonts: fonts.length ? fonts : undefined,
      headers: {
        "Cache-Control":
          "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400",
      },
    },
  );
}
