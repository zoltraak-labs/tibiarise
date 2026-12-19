"use client";

import type { FeedEvent, SocialNetwork } from "@tibiarise/shared";
import { Skeleton } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { type AppLocale, formatCompact, formatNumber } from "@/lib/format";
import { useSocialProfile } from "@/queries/social.queries";
import { CharacterAvatar } from "./character-avatar";
import { FollowAsSwitcher, FollowButton } from "./follow-button";

const NETWORK_COLORS: Record<
  SocialNetwork,
  { bg: string; fg: string; mark: string }
> = {
  twitch: { bg: "#9146FF", fg: "#FFFFFF", mark: "TW" },
  kick: { bg: "#53FC18", fg: "#15161A", mark: "KK" },
  youtube: { bg: "#FF0033", fg: "#FFFFFF", mark: "YT" },
  instagram: { bg: "#E1306C", fg: "#FFFFFF", mark: "IG" },
  tiktok: { bg: "var(--ink)", fg: "var(--paper)", mark: "TT" },
  x: { bg: "var(--ink)", fg: "var(--paper)", mark: "X" },
};

const CARD = "rounded-[28px] bg-paper-2 p-6 shadow-[var(--shadow)]";

function formatSaveDay(dateKey: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${dateKey}T00:00:00Z`));
}

/** One line of "Atividade recente". */
export function EventText({ event }: { event: FeedEvent }) {
  const t = useTranslations("Social.events");
  const tb = useTranslations("Badges");
  const locale = useLocale() as AppLocale;
  if (event.type === "level") {
    return (
      <>{t("level", { level: formatNumber(Number(event.value), locale) })}</>
    );
  }
  if (event.type === "record") {
    return (
      <>{t("record", { xp: formatCompact(Number(event.value), locale) })}</>
    );
  }
  return (
    <>
      {t("achievement", {
        badge: tb(`${event.value}.name` as never),
        tier: tb(`tier.${event.tier ?? "novato"}` as never),
      })}
    </>
  );
}

/**
 * Social block of the character page: public counters, follow button,
 * mutuals, and for verified characters the owner's links, other characters
 * and recent activity. Loaded on the client because it depends on the viewer.
 */
export function SocialBlock({ name }: { name: string }) {
  const t = useTranslations("Social");
  const locale = useLocale() as AppLocale;
  const { data } = useSocialProfile(name);
  const [asChar, setAsChar] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [following, setFollowing] = useState(false);
  const [counts, setCounts] = useState<{ followers: number } | null>(null);

  useEffect(() => {
    if (data) setFollowing(data.viewer.following);
  }, [data]);

  if (!data) {
    return <Skeleton className="h-[120px] w-full rounded-[28px]" />;
  }

  const actor = {
    signedIn: data.viewer.signedIn,
    active: asChar ?? data.viewer.active,
    characters: data.viewer.characters,
  };
  const followers = (counts?.followers ?? data.followers) + 0;
  const profilePath = `/character/${encodeURIComponent(name)}`;
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const unit = new Intl.ListFormat(locale, { type: "unit" });

  const switchActor = async (character: { id: string; name: string }) => {
    setAsChar(character);
    const response = await fetch(
      `/api/character/${encodeURIComponent(name)}/follow?as=${character.id}`,
    ).catch(() => null);
    if (response?.ok) setFollowing((await response.json()).following);
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}`;
    try {
      if (navigator.share) {
        await navigator.share({ url, title: name });
        track("share_action", {
          surface: "character_profile",
          action: "share",
          outcome: "shared",
        });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success(t("profile.copied"));
        track("share_action", {
          surface: "character_profile",
          action: "copy_link",
        });
      }
    } catch {
      // Closing the share sheet is not an error.
    }
  };

  return (
    <section aria-label={t("profile.label")} className="flex flex-col gap-4">
      <div className={CARD}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link
            href={`${profilePath}/seguidores`}
            className="text-[15px] text-ink hover:underline"
          >
            {t("profile.followers", { count: followers })}
          </Link>
          <Link
            href={`${profilePath}/seguindo`}
            className="text-[15px] text-ink hover:underline"
          >
            {t("profile.following", { count: data.following })}
          </Link>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={share}
              className="inline-flex h-11 cursor-pointer items-center rounded-full bg-paper-4 px-5 text-[14px] text-ink"
            >
              {t("profile.share")}
            </button>
            <FollowButton
              key={`${actor.active?.id}-${following}`}
              name={name}
              following={following}
              isOwnCharacter={data.viewer.isOwnCharacter}
              actor={actor}
              source="profile"
              onChange={(next) => {
                setFollowing(next);
                setCounts({ followers: followers + (next ? 1 : -1) });
              }}
            />
          </div>
        </div>
        {data.mutuals.names.length > 0 && (
          <p className="mt-3 text-[13px] text-ink-3">
            {data.mutuals.more > 0
              ? t("profile.mutualsMore", {
                  names: unit.format(data.mutuals.names),
                  count: data.mutuals.more,
                })
              : t("profile.mutuals", {
                  names: list.format(data.mutuals.names),
                })}
          </p>
        )}
        {!data.viewer.isOwnCharacter && (
          <div className="mt-2">
            <FollowAsSwitcher actor={actor} onSwitch={switchActor} />
          </div>
        )}
        {data.links.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {data.links.map((link) => {
              const style = NETWORK_COLORS[link.network];
              return (
                <li key={link.network}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow ugc"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-paper-3 py-1 pr-4 pl-1.5 text-[13px] text-ink hover:bg-paper-4"
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-8 place-items-center rounded-full text-[11px] font-semibold"
                      style={{ background: style.bg, color: style.fg }}
                    >
                      {style.mark}
                    </span>
                    <span>
                      <span className="sr-only">
                        {t(`networks.${link.network}`)}{" "}
                      </span>
                      {link.handle}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {(data.others.length > 0 || data.recent.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.others.length > 0 && (
            <div className={CARD}>
              <h2 className="text-[15px] font-medium text-ink">
                {t("profile.othersTitle")}
              </h2>
              <p className="mb-3 text-[13px] text-ink-3">
                {t("profile.othersCount", { count: data.others.length })}
              </p>
              <ul className="flex flex-col gap-1">
                {data.others.map((other) => (
                  <li
                    key={other.id}
                    className="flex items-center gap-3 rounded-[16px] p-2 odd:bg-paper-3"
                  >
                    <CharacterAvatar character={other} />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/character/${encodeURIComponent(other.name)}`}
                        className="block truncate text-[14px] font-medium text-ink hover:underline"
                      >
                        {other.name}
                      </Link>
                      <span className="block truncate text-[12px] text-ink-3">
                        {t("profile.otherSub", {
                          vocation: other.vocation ?? "",
                          world: other.world,
                          level: formatNumber(other.level, locale),
                        })}
                      </span>
                      <span className="block text-[12px] text-ink-3">
                        {t("profile.followersShort", {
                          count: other.followers,
                        })}
                      </span>
                    </div>
                    <FollowButton
                      name={other.name}
                      verified
                      following={other.viewerFollows}
                      isOwnCharacter={other.isViewer}
                      actor={actor}
                      source="other_characters"
                      className="h-9 min-w-[96px] px-4 text-[13px]"
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.recent.length > 0 && (
            <div className={CARD}>
              <h2 className="mb-3 text-[15px] font-medium text-ink">
                {t("profile.recentTitle")}
              </h2>
              <ul className="flex flex-col gap-2">
                {data.recent.map((event) => (
                  <li
                    key={`${event.type}-${event.dateKey}-${event.value}`}
                    className="rounded-[16px] bg-paper-3 px-4 py-3"
                  >
                    <span className="block text-[14px] text-ink">
                      <EventText event={event} />
                    </span>
                    <span className="block text-[12px] text-ink-3">
                      {formatSaveDay(event.dateKey, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <p className="px-2 text-[12px] text-ink-3">{t("profile.note")}</p>
    </section>
  );
}
