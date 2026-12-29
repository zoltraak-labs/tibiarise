"use client";

import { addDays } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/routing";
import {
  type AppLocale,
  calendarDay,
  formatCompact,
  formatDate,
  formatNumber,
} from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { levelExperience } from "@/utils/level-formulae";
import { Goal } from "./goal";

const STREAK_DAYS = 14;
const SPARK = "M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z";

const cardClass = "rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]";
const eyebrowClass = "text-[13px] font-medium text-ink-3";
const displayStyle = { fontVariationSettings: "'SOFT' 100, 'opsz' 144" };

/** Fourteen dots, newest on the right: filled when the day had XP. */
function StreakDots() {
  const t = useTranslations("CharacterPage.streak");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  if (!data) return null;

  const days = data.experienceTable.slice(0, STREAK_DAYS).reverse();
  const last30 = data.experienceTable.slice(0, 30);
  const activeDays = last30.filter((day) => day.experience > 0).length;
  const streak = data.character.streak ?? 0;

  return (
    <section
      aria-labelledby="streak-title"
      data-reveal=""
      className={cardClass}
    >
      <h2 id="streak-title" className={eyebrowClass}>
        {t("title")}
      </h2>
      <div
        className="font-display text-[40px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink"
        style={displayStyle}
      >
        {t("value", { days: streak })}
      </div>
      <ol className="mt-[18px] grid grid-cols-7 gap-2">
        {days.map((day, index) => {
          const active = day.experience > 0;
          const date = calendarDay(day.day);
          const weekday = formatDate(date, locale, { weekday: "narrow" });
          const full = formatDate(date, locale, {
            day: "2-digit",
            month: "2-digit",
          });
          const title = active
            ? `${full} · +${formatNumber(day.experience, locale)} XP`
            : `${full} · ${t("noHunt")}`;
          return (
            <li
              key={day.date}
              title={title}
              className="flex min-w-0 flex-col items-center gap-1.5"
            >
              <span
                className={`flex aspect-square w-full items-center justify-center rounded-full ${
                  active ? "" : "bg-paper-3"
                }`}
                style={active ? { background: "var(--voc)" } : undefined}
              >
                {active && (
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                    fill="none"
                    stroke="#0D0E10"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2.5 6.2l2.3 2.3 4.7-5" />
                  </svg>
                )}
                <span className="sr-only">{title}</span>
              </span>
              <span
                aria-hidden="true"
                className={`text-[11px] ${index === days.length - 1 ? "text-ink" : "text-ink-3"}`}
              >
                {weekday}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3.5 text-[13px] text-ink-3">
        {t("summary", { active: activeDays, total: last30.length })}
      </p>
    </section>
  );
}

/** Next round level with an estimate from the last 30 days' average. */
function NextGoal() {
  const t = useTranslations("CharacterPage.nextGoal");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  const [custom, setCustom] = useState<number | null>(null);
  // The forecast date depends on today and the viewer's zone: client only.
  const hydrated = useHydrated();
  if (!data || data.experienceTable.length === 0) return null;

  const level = data.character.level;
  const defaultTarget = (Math.floor(level / 100) + 1) * 100;
  const target = custom && custom > level ? custom : defaultTarget;
  const base = Math.floor(level / 100) * 100;
  const progress = Math.min(Math.max((level - base) / (target - base), 0), 1);

  const latest = data.experienceTable[0];
  const last30 = data.experienceTable.slice(0, 30);
  const average =
    last30.reduce((sum, day) => sum + day.experience, 0) / (last30.length || 1);
  const remainingXp = levelExperience(target) - latest.totalExperience;
  const days =
    average > 0 && remainingXp > 0 ? Math.ceil(remainingXp / average) : null;
  const eta = days === null ? null : addDays(new Date(), days);
  const forecast =
    eta && hydrated
      ? formatDate(eta, locale, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "";

  return (
    <section aria-labelledby="goal-title" data-reveal="" className={cardClass}>
      <div className="flex items-center justify-between">
        <h2 id="goal-title" className={eyebrowClass}>
          {t("title")}
        </h2>
        <Goal
          experienceTable={data.experienceTable}
          onApply={setCustom}
          trigger={
            <button
              type="button"
              className="min-h-11 rounded-full bg-paper-3 px-3 text-[13px] text-ink"
            >
              {t("edit")}
            </button>
          }
        />
      </div>
      <div
        className="font-display text-[40px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink"
        style={displayStyle}
      >
        {t("level", { level: target })}
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-label={t("remaining", { n: target - level })}
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-paper-3"
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${progress * 100}%`, background: "var(--voc)" }}
        />
      </div>
      <div className="mt-2 flex justify-between text-[12px] text-ink-3">
        <span>{formatNumber(level, locale)}</span>
        <span>{t("remaining", { n: target - level })}</span>
        <span>{formatNumber(target, locale)}</span>
      </div>
      {days !== null && (
        <div className="mt-[18px] flex gap-2.5">
          <div className="flex-1 rounded-2xl bg-paper-3 px-3.5 py-3">
            <div className="text-[12px] text-ink-3">{t("estimated")}</div>
            <div className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
              {t("daysValue", { n: days })}
            </div>
          </div>
          <div className="flex-1 rounded-2xl bg-paper-3 px-3.5 py-3">
            <div className="text-[12px] text-ink-3">{t("forecast")}</div>
            <div className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
              {forecast || "—"}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** Best day ever, highlighted in the record colour with the spark mark. */
function PersonalRecord() {
  const t = useTranslations("CharacterPage.record");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  const record = data?.bestDayEver;
  if (!record) return null;
  const recordDate = formatDate(calendarDay(record.date), locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <section
      aria-labelledby="record-title"
      data-reveal=""
      className="rounded-[32px] bg-gold-tint p-6"
    >
      <div className="flex items-center justify-between">
        <h2
          id="record-title"
          className="text-[13px] font-medium text-gold-text"
        >
          {t("title")}
        </h2>
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 20 20"
          fill="none"
          stroke="var(--gold-text)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 3h8v4a4 4 0 0 1-8 0z" />
          <path d="M6 5H3.5a2.5 2.5 0 0 0 2.6 3" />
          <path d="M14 5h2.5a2.5 2.5 0 0 1-2.6 3" />
          <path d="M10 11v3" />
          <path d="M7 17h6" />
        </svg>
      </div>
      <div className="mt-1.5 flex items-center gap-2.5">
        <span
          className="font-display text-[44px] font-semibold leading-[1.05] tracking-[-0.02em] text-ink [font-variant-numeric:lining-nums]"
          style={displayStyle}
        >
          +{formatCompact(record.xp, locale)}
        </span>
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 12 12"
          fill="var(--gold-text)"
          className="twinkle"
        >
          <path d={SPARK} />
        </svg>
      </div>
      {recordDate ? (
        <div className="text-[13px] text-ink-3">
          {t("subtitle", { date: recordDate })}
        </div>
      ) : null}
    </section>
  );
}

/** "2h 05m" from minutes. */
function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  return hours > 0 ? `${hours}h ${rest}m` : `${rest}m`;
}

/**
 * Latest session of a public party the character is in. Hidden when the
 * character has no public party hunts.
 */
function LastPartyHunt() {
  const t = useTranslations("CharacterPage.partyHunt");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  const hunt = data?.lastPartyHunt;
  if (!hunt) return null;

  const signed = (value: number) =>
    `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatNumber(Math.abs(value), locale)}`;
  const share =
    hunt.participants && hunt.participants > 0
      ? Math.floor(hunt.balance / hunt.participants)
      : null;
  const meta = [
    formatDate(hunt.huntDate, locale, { day: "numeric", month: "short" }),
    hunt.duration ? formatDuration(hunt.duration) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      aria-labelledby="party-hunt-title"
      data-reveal=""
      className={cardClass}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="party-hunt-title" className={eyebrowClass}>
          {t("title")}
        </h2>
        <span className="text-[12px] text-ink-3">{meta}</span>
      </div>
      <div className="mt-1 text-[22px] font-semibold tracking-[-0.025em] text-ink">
        {hunt.huntName || t("untitled")}
      </div>
      <Link
        href={`/party/${hunt.party.slug}`}
        className="inline-flex min-h-11 items-center text-[13px] text-ink-3 underline-offset-4 hover:text-ink hover:underline"
      >
        {hunt.party.name}
      </Link>
      <dl className="mt-1 flex flex-col gap-2 rounded-[18px] bg-paper-3 px-4 py-3.5 text-[14px] [font-variant-numeric:tabular-nums]">
        <div className="flex justify-between">
          <dt className="text-ink-3">{t("loot")}</dt>
          <dd className="text-ink">{formatNumber(hunt.loot, locale)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-3">{t("supplies")}</dt>
          <dd className="text-ink">{signed(-Math.abs(hunt.supplies))}</dd>
        </div>
        <div aria-hidden="true" className="h-px bg-ink-4" />
        <div className="flex justify-between font-semibold">
          <dt className="text-ink">{t("balance")}</dt>
          <dd
            style={{
              color: hunt.balance < 0 ? "var(--danger)" : "var(--voc-text)",
            }}
          >
            {signed(hunt.balance)}
          </dd>
        </div>
      </dl>
      {share !== null && hunt.participants && (
        <p className="mt-2.5 text-[13px] text-ink-3">
          {t("perMember", {
            gp: formatNumber(share, locale),
            n: hunt.participants,
          })}
        </p>
      )}
    </section>
  );
}

/**
 * Right-hand column: streak, next goal, personal record and party hunt.
 * Fourteen empty streak dots say nothing about an inactive character.
 */
export function CharacterSide({ inactive = false }: { inactive?: boolean }) {
  return (
    <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
      {!inactive && <StreakDots />}
      <NextGoal />
      <PersonalRecord />
      <LastPartyHunt />
    </aside>
  );
}
