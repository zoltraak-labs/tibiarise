"use client";

import { AchievementBadge, type AchievementTier } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { type AppLocale, formatNumber } from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";
import {
  type BadgeId,
  type BadgeTier,
  calculateBadges,
} from "@/utils/calculate-badges";

/** Glyph paths per achievement, from the redesign spec (24×24 box). */
const GLYPHS: Record<BadgeId, string[]> = {
  presenca: [
    "M12 2.5c.8 3.2 4.8 5 4.8 10a4.8 4.8 0 0 1-9.6 0c0-2.3 1.2-3.8 2.4-4.8 0 2.2 1.1 3.3 2.4 3.3 0-3.1-.9-5.6 0-8.5z",
  ],
  a_grande_conta: [
    "M5 7c0-1.4 3.1-2.5 7-2.5s7 1.1 7 2.5-3.1 2.5-7 2.5S5 8.4 5 7z",
    "M5 7v5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V7",
    "M5 12v5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-5",
  ],
  ascensao: ["M2.5 20l6.5-9 4 5.5 2.5-3.5 6 7z", "M13 9V3.5l4 1.8-4 1.8"],
  predador: [
    "M6 3.5c3 4 3.5 10 1 17",
    "M11.5 3c3 4.5 3.2 11 .6 18",
    "M17 4c2.8 4 3 9.5 1 15.5",
  ],
  sem_intervalo: [
    "M8 8.5c-2 0-3.5 1.6-3.5 3.5s1.5 3.5 3.5 3.5c3.5 0 4.5-7 8-7 2 0 3.5 1.6 3.5 3.5s-1.5 3.5-3.5 3.5c-3.5 0-4.5-7-8-7z",
  ],
};

/** Achievements the API can compute today. The spec's other three
 * (Elite, Caçador de Ouro, Força do Grupo) need data we do not collect. */
const ORDER: BadgeId[] = [
  "sem_intervalo",
  "presenca",
  "ascensao",
  "a_grande_conta",
  "predador",
];

const NEXT_TIER: Record<BadgeTier, BadgeTier | null> = {
  none: "novato",
  novato: "cacador",
  cacador: "veterano",
  veterano: "mestre",
  mestre: "lendario",
  lendario: null,
};

/** The achievement closest to its next tier, excluding the maxed ones. */
function NextAchievement({
  badges,
}: {
  badges: ReturnType<typeof calculateBadges>;
}) {
  const t = useTranslations("CharacterPage");
  const locale = useLocale() as AppLocale;
  const candidates = badges
    .filter((badge) => badge.tier !== "lendario")
    .sort((a, b) => b.progress - a.progress);
  const next = candidates[0];
  if (!next) return null;

  const name = t(`header.badges.${next.id}`);
  const target = next.threshold;
  return (
    <div
      className="mb-6 rounded-[24px] p-5"
      style={{ background: "var(--paper-2)" }}
    >
      <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">
        {t("nextAchievement.title")}
      </div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <span className="font-medium text-ink">{name}</span>
        <span className="font-mono text-[12px] text-ink-2">
          {t("nextAchievement.progress", {
            current: formatNumber(next.current, locale),
            target: formatNumber(target, locale),
          })}
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-paper-3"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(next.progress * 100)}
        aria-label={name}
      >
        <div
          className="h-full rounded-full bg-brand"
          style={{ width: `${Math.min(next.progress, 1) * 100}%` }}
        />
      </div>
    </div>
  );
}

export function AchievementsSection() {
  const t = useTranslations("CharacterPage");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();

  if (!data) return null;

  const badges = calculateBadges(data);

  return (
    <section aria-labelledby="achievements-title" className="px-6 sm:px-8">
      <NextAchievement badges={badges} />
      <h2
        id="achievements-title"
        className="mb-4 font-display text-[28px] font-medium tracking-[-0.01em] text-ink"
        style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
      >
        {t("achievements.title")}
      </h2>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {ORDER.map((id) => {
          const badge = badges.find((item) => item.id === id);
          if (!badge) return null;
          const next = NEXT_TIER[badge.tier];
          const remaining = Math.max(badge.threshold - badge.current, 0);
          const name = t(`header.badges.${id}`);
          return (
            <li
              key={id}
              className="flex flex-col items-center gap-3 rounded-[24px] p-5 text-center"
              style={{ background: "var(--paper-2)" }}
            >
              <AchievementBadge
                glyph={GLYPHS[id]}
                tier={badge.tier as AchievementTier}
                locked={!badge.unlocked}
                label={name}
              />
              <div className="font-medium text-ink">{name}</div>
              <p className="text-[12px] text-ink-2">
                {t(`achievements.items.${id}`)}
              </p>
              <p className="font-mono text-[11px] text-ink-3">
                {next === null
                  ? t("achievements.complete")
                  : t("achievements.nextTier", {
                      n: formatNumber(remaining, locale),
                      tier: t(`header.tiers.${next}`),
                    })}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
