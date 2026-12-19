"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatNumber } from "@/lib/format";
import type {
  FollowListPage,
  FollowListRowData,
} from "@/services/social/types";
import { CharacterAvatar } from "./character-avatar";
import { FollowButton } from "./follow-button";

interface Props {
  name: string;
  kind: "followers" | "following";
  actor: {
    signedIn: boolean;
    active: { id: string; name: string } | null;
    characters: { id: string; name: string }[];
  };
}

/** Searchable, paginated followers / following list of a character. */
export function FollowList({ name, kind, actor }: Props) {
  const t = useTranslations("Social.list");
  const locale = useLocale() as AppLocale;
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<FollowListRowData[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const request = useRef(0);

  const load = useCallback(
    async (nextPage: number, q: string, append: boolean) => {
      const id = ++request.current;
      setState("loading");
      const url = `/api/character/${encodeURIComponent(name)}/${kind}?page=${nextPage}&q=${encodeURIComponent(q)}`;
      const response = await fetch(url).catch(() => null);
      if (id !== request.current) return;
      if (!response?.ok) {
        setState("error");
        return;
      }
      const data: FollowListPage = await response.json();
      setRows((current) => (append ? [...current, ...data.rows] : data.rows));
      setHasMore(data.hasMore);
      setHidden(data.hidden);
      setPage(nextPage);
      setState("ready");
    },
    [name, kind],
  );

  useEffect(() => {
    const timer = setTimeout(() => load(1, query, false), query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("search")}
        aria-label={t("search")}
        maxLength={40}
        className="h-11 w-full rounded-full bg-paper-3 px-5 text-[14px] text-ink placeholder:text-ink-3 sm:max-w-[320px]"
      />
      {hidden && (
        <p className="rounded-[20px] bg-paper-3 p-5 text-[14px] text-ink-3">
          {t(kind === "followers" ? "hiddenFollowers" : "hiddenFollowing")}
        </p>
      )}
      {!hidden && state === "ready" && rows.length === 0 && (
        <p className="p-5 text-[14px] text-ink-3">
          {query ? t("noResults") : t("empty")}
        </p>
      )}
      {state === "error" && (
        <p role="alert" className="p-5 text-[14px] text-danger">
          {t("error")}
        </p>
      )}
      <ul className="flex flex-col">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex items-center gap-3 rounded-[16px] p-2 odd:bg-paper-3"
          >
            <CharacterAvatar character={row} size={44} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/character/${encodeURIComponent(row.name)}`}
                  className="truncate text-[15px] font-medium text-ink hover:underline"
                >
                  {row.name}
                </Link>
                {row.verified && (
                  <span className="text-[11px] text-brand-text">
                    {t("verified")}
                  </span>
                )}
                {row.followsViewer && (
                  <span className="rounded-full bg-paper-4 px-2 py-0.5 text-[11px] text-ink-3">
                    {t("followsYou")}
                  </span>
                )}
              </div>
              <span className="block truncate text-[12px] text-ink-3">
                {t("sub", {
                  vocation: row.vocation ?? "",
                  world: row.world,
                  level: formatNumber(row.level, locale),
                })}
              </span>
            </div>
            <FollowButton
              name={row.name}
              verified={row.verified}
              following={row.viewerFollows}
              isOwnCharacter={row.isViewer}
              actor={actor}
              source={
                kind === "followers" ? "followers_list" : "following_list"
              }
            />
          </li>
        ))}
      </ul>
      {hasMore && (
        <button
          type="button"
          disabled={state === "loading"}
          onClick={() => load(page + 1, query, true)}
          className="mx-auto h-11 cursor-pointer rounded-full bg-paper-4 px-6 text-[14px] text-ink disabled:opacity-60"
        >
          {t("loadMore")}
        </button>
      )}
    </div>
  );
}
