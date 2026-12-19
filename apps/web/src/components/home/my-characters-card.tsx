"use client";

import { ProfileFrame, VocationAvatar } from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { useGetUserCharacters } from "@/queries/user-data.query";

/** "Seus personagens": only rendered for signed-in users with tracked characters. */
export function MyCharactersCard() {
  const t = useTranslations("Homepage.mine");
  const { data: session } = useSession();
  const email = session?.user?.email ?? "";
  const { data } = useGetUserCharacters(email, true);
  const characters = Array.isArray(data) ? data.slice(0, 3) : [];

  if (!email) return null;

  return (
    <section
      aria-labelledby="home-mine"
      data-reveal=""
      className="flex min-w-0 flex-[1_1_380px] flex-col gap-3 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="home-mine"
          className="font-display text-[26px] font-semibold tracking-[-0.015em] text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("title")}
        </h2>
        <Link
          href="/dashboard/characters"
          className="inline-flex min-h-11 items-center text-[13px] text-ink-2 underline-offset-2 hover:underline"
        >
          {t("manage")}
        </Link>
      </div>

      {characters.map((character) => {
        const streak = (character as { streak?: number }).streak;
        return (
          <Link
            key={character.id}
            href={`/character/${encodeURIComponent(character.name)}`}
            className="lift flex items-center gap-3.5 rounded-[22px] bg-paper-3 p-3.5 text-ink"
          >
            <ProfileFrame tier={character.frameTier ?? "none"} size={56}>
              <VocationAvatar
                vocation={character.vocation}
                name={character.name}
                photoUrl={character.photoUrl}
                size="fill"
              />
            </ProfileFrame>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">
                {character.name}
              </span>
              <span className="block truncate text-[13px] text-ink-2">
                {[character.vocation, character.world]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <span className="text-right">
              <span className="block text-[15px] font-semibold">
                {t("level", { level: character.level })}
              </span>
              {streak ? (
                <span
                  className={cn(
                    "block text-[12px]",
                    streak > 1 ? "text-brand-text" : "text-ink-2",
                  )}
                >
                  {t("streak", { count: streak })}
                </span>
              ) : null}
            </span>
          </Link>
        );
      })}

      <Link
        href="/dashboard/characters"
        className="mt-auto flex h-11 items-center justify-center rounded-full border-[1.5px] border-dashed border-ink-4 text-sm text-ink-2"
      >
        {t("add")}
      </Link>
    </section>
  );
}
