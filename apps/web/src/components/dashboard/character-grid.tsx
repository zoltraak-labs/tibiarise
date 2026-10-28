"use client";

import { PlusIcon } from "@phosphor-icons/react";
import { ProfileFrame, Skeleton, VocationAvatar } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatNumber } from "@/lib/format";

export interface Character {
  id: string;
  name: string;
  world: string;
  vocation?: string | null;
  /** Owner-uploaded profile photo, when visible. */
  photoUrl?: string | null;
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

const GRID =
  "grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-4";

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
      <div aria-busy="true" className={GRID}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-[236px] rounded-[32px]" />
        ))}
      </div>
    );
  }

  return (
    <div className={GRID}>
      {characters.map((character) => (
        <div key={character.id} data-reveal="" className="flex">
          <Link
            href={`/character/${encodeURIComponent(character.name)}`}
            className="group lift flex flex-1 flex-col gap-[18px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <div className="flex items-center gap-4">
              <ProfileFrame tier="none" size={72}>
                <VocationAvatar
                  vocation={character.vocation}
                  name={character.name}
                  photoUrl={character.photoUrl}
                  size="fill"
                />
              </ProfileFrame>
              <div className="min-w-0">
                <div
                  className="truncate font-display text-[24px] font-semibold tracking-[-0.015em] text-ink group-hover:underline"
                  style={DISPLAY_FONT}
                >
                  {character.name}
                </div>
                <div className="truncate text-[13px] text-ink-2">
                  {character.vocation || t("unknownVocation")} ·{" "}
                  {character.world}
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-[18px] bg-paper-3 px-3.5 py-3">
                <dt className="text-[12px] text-ink-2">{t("level")}</dt>
                <dd
                  className="mt-0.5 font-display text-[28px] font-semibold leading-none text-ink [font-variant-numeric:lining-nums]"
                  style={DISPLAY_FONT}
                >
                  {formatNumber(character.level, locale)}
                </dd>
              </div>
              <div className="rounded-[18px] bg-paper-3 px-3.5 py-3">
                <dt className="text-[12px] text-ink-2">{t("streak")}</dt>
                <dd
                  className="mt-0.5 font-display text-[28px] font-semibold leading-none text-ink [font-variant-numeric:lining-nums]"
                  style={DISPLAY_FONT}
                >
                  {t("streakDays", { days: character.streak ?? 0 })}
                </dd>
              </div>
            </dl>

            <span className="text-[13px] font-medium text-brand-text">
              {t("viewProfile")} →
            </span>
          </Link>
        </div>
      ))}

      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="flex min-h-[200px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[32px] bg-paper-3 text-[14px] font-medium text-ink-2 transition-colors hover:bg-paper-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-11 items-center justify-center rounded-full bg-paper-2 text-ink shadow-[var(--shadow)]"
          >
            <PlusIcon size={18} />
          </span>
          {t("add")}
        </button>
      )}
    </div>
  );
}
