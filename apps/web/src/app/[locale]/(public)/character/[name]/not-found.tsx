"use client";

import { Button } from "@tibiarise/ui";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/routing";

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
  const [query, setQuery] = useState(requested);

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length >= 2)
      router.push(`/character/${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="mx-auto flex max-w-[640px] flex-col items-center gap-6 px-6 py-20 text-center">
      <h1 className="font-display text-[44px] font-medium leading-none tracking-[-0.02em] text-ink sm:text-[56px]">
        {t("title")}
      </h1>
      <p className="max-w-[48ch] text-[15px] text-ink-2">{t("description")}</p>

      <form onSubmit={search} className="flex w-full max-w-[420px] gap-2">
        <label className="sr-only" htmlFor="character-search">
          {t("searchLabel")}
        </label>
        <input
          id="character-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("searchPlaceholder")}
          className="h-11 flex-1 rounded-full bg-paper-3 px-5 text-[14px] text-ink placeholder:text-ink-3"
        />
        <Button type="submit" size="default">
          {t("search")}
        </Button>
      </form>

      {requested && (
        <Button asChild variant="secondary">
          <Link href={`/dashboard/characters`}>
            {t("track", { name: requested })}
          </Link>
        </Button>
      )}
    </div>
  );
}
