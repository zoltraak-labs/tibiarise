"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { AchievementBadge, ProfileFrame, VocationAvatar } from "@tibiarise/ui";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link, useRouter } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import type { LiveCharacterLookup } from "@/services/character/live-character-lookup";

// "Predador" claws, the locked glyph used on the not-found state.
const CLAWS = [
  "M6 3.5c3 4 3.5 10 1 17",
  "M11.5 3c3 4.5 3.2 11 .6 18",
  "M17 4c2.8 4 3 9.5 1 15.5",
];

interface Suggestion {
  name: string;
  vocation: string | null;
  level: number;
  world: string;
}

/** The character segment of `/{locale}/character/{name}`, decoded. */
function nameFromPath(pathname: string): string {
  const match = pathname.match(/\/character\/([^/?#]+)/);
  if (!match) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export default function CharacterNotFound() {
  const t = useTranslations("CharacterPage.notFoundState");
  const pathname = usePathname();
  const router = useRouter();
  const requested = nameFromPath(pathname);

  useEffect(() => {
    track("character_not_found");
  }, []);
  const [query, setQuery] = useState(requested);

  const { data: suggestions } = useQuery<Suggestion[]>({
    queryKey: ["character-suggest", requested],
    queryFn: async () => {
      const response = await fetch(
        `/api/character-suggest?name=${encodeURIComponent(requested)}`,
      );
      return response.ok ? response.json() : [];
    },
    enabled: requested.length >= 2,
    staleTime: 5 * 60 * 1000,
  });

  // Client-only: crawlers that skip JS never hit TibiaData. A timeout or
  // error leaves `live` empty and the original copy stays on screen.
  const { data: live } = useQuery<LiveCharacterLookup>({
    queryKey: ["character-live", requested],
    queryFn: async () => {
      const response = await fetch(
        `/api/character-lookup?name=${encodeURIComponent(requested)}`,
      );
      return response.ok
        ? response.json()
        : ({ status: "unavailable" } satisfies LiveCharacterLookup);
    },
    enabled: requested.length >= 2,
    staleTime: 5 * 60 * 1000,
    retry: 0,
  });

  const liveName = live?.status === "found" ? live.name : requested;
  const description =
    live?.status === "found"
      ? t("descriptionUntracked", {
          name: live.name,
          level: live.level,
          world: live.world,
        })
      : live?.status === "missing"
        ? t("descriptionMissing")
        : t("description");

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length >= 2)
      track("character_searched", { source: "not_found" });
    router.push(`/character/${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="mx-auto flex max-w-[720px] flex-col items-center gap-5 px-4 pb-24 pt-[72px] text-center sm:px-8">
      <AchievementBadge
        glyph={CLAWS}
        tier="none"
        locked
        size={96}
        label={t("badgeLabel")}
      />
      <h1
        className="mt-2 font-display text-[clamp(32px,6vw,46px)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink"
        style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
      >
        {requested ? t("titleNamed", { name: liveName }) : t("title")}
      </h1>
      <p className="max-w-[480px] text-base text-ink-2">{description}</p>

      <form
        onSubmit={search}
        className="mt-2 flex h-14 w-full max-w-[520px] items-center gap-2.5 rounded-full bg-paper-2 pl-5 pr-2 shadow-[var(--shadow)]"
      >
        <MagnifyingGlass
          size={18}
          aria-hidden="true"
          className="shrink-0 text-ink-2"
        />
        <input
          id="character-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t("searchLabel")}
          placeholder={t("searchPlaceholder")}
          className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-3"
        />
        <button
          type="submit"
          className="h-11 shrink-0 rounded-full bg-brand px-5 text-sm font-semibold text-[#0d0e10]"
        >
          {t("search")}
        </button>
      </form>

      {suggestions && suggestions.length > 0 && (
        <section
          aria-labelledby="did-you-mean"
          className="mt-3 w-full max-w-[520px] text-left"
        >
          <h2 id="did-you-mean" className="mb-2 text-[13px] text-ink-2">
            {t("didYouMean")}
          </h2>
          <ul className="rounded-[24px] bg-paper-2 p-2 shadow-[var(--shadow)]">
            {suggestions.map((s) => (
              <li key={s.name}>
                <Link
                  href={`/character/${encodeURIComponent(s.name)}`}
                  className="flex items-center gap-3.5 rounded-2xl px-3 py-2.5 text-ink hover:bg-paper-3"
                >
                  <ProfileFrame tier="none" size={44}>
                    <VocationAvatar
                      vocation={s.vocation}
                      name={s.name}
                      size="fill"
                    />
                  </ProfileFrame>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {s.name}
                    </span>
                    <span className="block truncate text-[13px] text-ink-2">
                      {[s.vocation, s.level, s.world]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-ink-2">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {requested && live?.status !== "missing" && (
        <Link
          href={`/dashboard/characters?name=${encodeURIComponent(liveName)}`}
          className="mt-2 inline-flex min-h-11 items-center text-sm text-ink-2 underline-offset-2 hover:underline"
        >
          {t("track", { name: liveName })}
        </Link>
      )}
    </div>
  );
}
