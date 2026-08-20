"use client";

import { useTranslations } from "next-intl";
import {
  useGetCharacterData,
  useProgressionMetrics,
} from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";

const NOT_AVAILABLE = "—";

/**
 * The character's standing, above the fold.
 *
 * This slot used to lead with the sum of a 30-day window, labelled "XP this
 * month" — a generic analytics framing that answered a question Tibia players
 * do not ask. It leads with level progress and vocation rank instead: how far to
 * the next level, and who is ahead on this world. Both are things a player reads
 * in the game client or the highscores every day.
 *
 * The window total is still here, demoted to the supporting row where it belongs.
 */
export function CharacterHero() {
  const { data } = useGetCharacterData();
  const { metrics, isLoading } = useProgressionMetrics();
  const t = useTranslations("CharacterPage");

  if (isLoading || !metrics || !data) return null;

  const { character } = data;
  const rank = character.vocationRank;
  const fmt = (n: number | null) =>
    n === null ? NOT_AVAILABLE : formatNumberToLocale(Math.round(n));

  const progressPct =
    metrics.levelProgress === null
      ? null
      : Math.round(metrics.levelProgress * 100);

  return (
    <div className="border-b border-border px-8 py-9 mb-[14px]">
      <div className="mx-auto flex max-w-[620px] flex-col items-center text-center">
        <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-3">
          {t("level")}
        </div>
        <div className="text-[clamp(44px,7vw,72px)] font-light leading-none tracking-[-0.04em] text-ink">
          <strong className="font-medium">{character.level}</strong>
        </div>

        {/* Progress toward the next level. Withheld rather than guessed when the
            stored experience total predates the live level. */}
        {progressPct !== null && metrics.xpToNextLevel !== null ? (
          <div className="mt-5 w-full max-w-[420px]">
            <div className="flex items-baseline justify-between font-mono text-[11px] text-ink-3">
              <span>{character.level}</span>
              <span className="text-sage">{progressPct}%</span>
              <span>{metrics.nextLevel}</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("hero.progressLabel", {
                level: metrics.nextLevel,
              })}
              className="mt-1.5 h-2 w-full overflow-hidden rounded-pill border border-border bg-paper-3"
            >
              <div
                className="h-full rounded-pill bg-sage transition-[width] duration-700"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-2.5 text-[13px] text-ink-2">
              {t("hero.toNextLevel", {
                xp: formatNumberToLocale(metrics.xpToNextLevel),
                level: metrics.nextLevel,
              })}
              {metrics.daysToNextLevel !== null && (
                <span className="text-ink-3">
                  {" · "}
                  {t("hero.etaDays", { days: metrics.daysToNextLevel })}
                </span>
              )}
            </p>
          </div>
        ) : (
          <p className="mt-4 max-w-[420px] font-mono text-[12px] leading-relaxed text-ink-3">
            {t("hero.progressUnavailable")}
          </p>
        )}

        {/* Standing among the same vocation line on the same world. */}
        {rank ? (
          <p className="mt-6 font-mono text-[13px] text-ink-2">
            <strong className="font-medium text-sage">
              {t("vocationRankLabel", {
                rank: rank.rank,
                vocation: character.vocation,
                world: character.world,
              })}
            </strong>
            <span className="text-ink-3">
              {" "}
              {t("hero.rankOf", { total: rank.total })}
            </span>
          </p>
        ) : (
          <p className="mt-6 font-mono text-[12px] text-ink-3">
            {character.vocation} · {character.world}
          </p>
        )}

        {/* Supporting figures. The window total lives here now, not in the lead. */}
        <dl className="mt-7 flex flex-wrap justify-center gap-x-9 gap-y-4">
          {[
            {
              l: t("hero.xpOverDays", { days: metrics.spanDays }),
              v: fmt(metrics.totalXp),
            },
            { l: t("hero.dayStreak"), v: String(metrics.streak) },
            { l: t("hero.avgDay"), v: fmt(metrics.avgXpPerCalendarDay) },
            {
              l: t("hero.bestDay"),
              v: metrics.bestDayInWindow
                ? fmt(metrics.bestDayInWindow.xp)
                : NOT_AVAILABLE,
            },
          ].map((stat) => (
            <div key={stat.l} className="text-center">
              <dd className="text-[20px] font-light tracking-[-0.02em] text-ink">
                <strong className="font-medium">{stat.v}</strong>
              </dd>
              <dt className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3">
                {stat.l}
              </dt>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
