"use client";

import { ProfileFrame, Skeleton, VocationAvatar } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatNumber } from "@/lib/format";

export interface Character {
  id: string;
  name: string;
  world: string;
  vocation?: string | null;
  level: number;
  experience?: string;
  streak?: number;
  createdAt?: string;
  updatedAt?: string;
  userId?: string | null;
  verified?: boolean | null;
  verifiedAt?: string | null;
}

interface CharacterGridProps {
  characters: Character[];
  loading?: boolean;
  onAdd?: () => void;
}

/** One card per tracked character: frame, level, streak and a link to the profile. */
export function CharacterGrid({
  characters,
  loading,
  onAdd,
}: CharacterGridProps) {
  const t = useTranslations("Dashboard.Home.card");
  const locale = useLocale() as AppLocale;

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="space-y-4 rounded-[28px] bg-paper-2 p-6">
            <div className="flex items-center gap-4">
              <Skeleton className="h-[72px] w-[72px] rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
            <Skeleton className="h-16 w-full rounded-[20px]" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {characters.map((character) => (
        <Link
          key={character.id}
          href={`/character/${encodeURIComponent(character.name)}`}
          className="group block rounded-[28px] bg-paper-2 p-6 transition-transform hover:-translate-y-0.5 motion-reduce:transform-none"
        >
          <div className="flex items-center gap-4">
            <ProfileFrame tier="none" size={72}>
              <VocationAvatar
                vocation={character.vocation}
                name={character.name}
                size="fill"
              />
            </ProfileFrame>
            <div className="min-w-0">
              <div
                className="truncate font-display text-[22px] font-medium text-ink group-hover:underline"
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {character.name}
              </div>
              <div className="truncate font-mono text-[12px] text-ink-3">
                {character.vocation || t("unknownVocation")} · {character.world}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-[20px] bg-paper-3 px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3">
                {t("level")}
              </div>
              <div className="mt-1 font-display text-[28px] font-medium leading-none text-ink">
                {formatNumber(character.level, locale)}
              </div>
            </div>
            <div className="rounded-[20px] bg-paper-3 px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3">
                {t("streak")}
              </div>
              <div className="mt-1 font-display text-[28px] font-medium leading-none text-ink">
                {t("streakDays", { days: character.streak ?? 0 })}
              </div>
            </div>
          </div>

          <div className="mt-4 font-mono text-[12px] text-brand-text">
            {t("viewProfile")} →
          </div>
        </Link>
      ))}

      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-[28px] border border-dashed border-border-strong text-[14px] text-ink-2 transition-colors hover:bg-paper-2"
        >
          <span className="text-[24px] leading-none">+</span>
          {t("add")}
        </button>
      )}
    </div>
  );
}
