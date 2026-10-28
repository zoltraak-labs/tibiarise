"use client";

import { Card, RingProgress } from "@tibiarise/ui";
import moment from "moment";
import { useLocale, useTranslations } from "next-intl";
import { type AppLocale, formatDate, formatNumber } from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { levelExperience } from "@/utils/level-formulae";

const STREAK_DAYS = 14;

/** Fourteen dots, newest on the right: filled when the day had XP. */
function StreakDots() {
  const t = useTranslations("CharacterPage.streak");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  if (!data) return null;

  const days = data.experienceTable.slice(0, STREAK_DAYS).reverse();
  const streak = data.character.streak ?? 0;

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">
          {t("title")}
        </span>
        <span className="text-[13px] text-ink-2">
          {t("days", { days: streak })}
        </span>
      </div>
      <ol className="grid grid-cols-7 gap-x-1 gap-y-2">
        {days.map((day) => {
          const active = day.experience > 0;
          const weekday = new Intl.DateTimeFormat(locale, {
            weekday: "narrow",
          }).format(moment(day.date).subtract(1, "day").toDate());
          return (
            <li
              key={day.date}
              className="flex min-w-0 flex-col items-center gap-1"
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] ${
                  active ? "bg-brand text-[#0d0e10]" : "bg-paper-3 text-ink-4"
                }`}
              >
                {active ? "✓" : ""}
                <span className="sr-only">
                  {`${weekday}: ${active ? "✓" : "–"}`}
                </span>
              </span>
              <span className="font-mono text-[10px] text-ink-3">
                {weekday}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Next level with an estimate from the last 30 days' average. */
function NextGoal() {
  const t = useTranslations("CharacterPage.nextGoal");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  if (!data || data.experienceTable.length === 0) return null;

  const latest = data.experienceTable[0];
  const last30 = data.experienceTable.slice(0, 30);
  const average =
    last30.reduce((sum, day) => sum + day.experience, 0) / (last30.length || 1);
  const nextLevel = data.character.level + 1;
  const remaining = levelExperience(nextLevel) - latest.totalExperience;
  const currentLevel = levelExperience(data.character.level);
  const progress =
    (latest.totalExperience - currentLevel) /
    (levelExperience(nextLevel) - currentLevel);

  if (average <= 0 || remaining <= 0) return null;

  const days = Math.ceil(remaining / average);
  const eta = moment().add(days, "days").toDate();

  return (
    <Card radius="md" padding="md" className="flex items-center gap-5">
      <RingProgress value={progress} size={72} strokeWidth={7}>
        <span className="font-display text-[15px] text-ink">
          {formatNumber(Math.round(progress * 100), locale)}%
        </span>
      </RingProgress>
      <div className="min-w-0">
        <div className="text-[15px] font-medium text-ink">{t("title")}</div>
        <div className="text-[14px] text-ink-2">
          {t("level", { level: nextLevel })}
        </div>
        <div className="font-mono text-[11px] text-ink-3">
          {t("days", { days: formatNumber(days, locale) })} ·{" "}
          {t("date", {
            date: formatDate(eta, locale, {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }),
          })}
        </div>
      </div>
    </Card>
  );
}

/** Best day ever, highlighted in the record colour with the spark mark. */
function PersonalRecord() {
  const t = useTranslations("CharacterPage.record");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  const record = data?.bestDayEver;
  if (!record) return null;

  return (
    <div
      className="relative overflow-hidden rounded-[24px] p-5"
      style={{ background: "var(--gold-tint)" }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 12 12"
        width={18}
        height={18}
        className="absolute right-4 top-4"
        style={{ fill: "var(--gold-text)" }}
      >
        <path d="M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z" />
      </svg>
      <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-gold-text">
        {t("title")}
      </div>
      <div
        className="mt-2 font-display text-[34px] font-medium leading-none text-gold-text"
        style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
      >
        {t("xp", { xp: formatNumber(record.xp, locale) })}
      </div>
      <div className="mt-2 font-mono text-[12px] text-gold-text opacity-80">
        {t("date", {
          date: formatDate(record.date, locale, {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
        })}
      </div>
    </div>
  );
}

/** Right-hand column: streak, next goal and personal record. */
export function CharacterSide() {
  return (
    <aside className="flex flex-col gap-4">
      <Card radius="md" padding="md">
        <StreakDots />
      </Card>
      <NextGoal />
      <PersonalRecord />
    </aside>
  );
}
