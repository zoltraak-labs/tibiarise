"use client";

import { ClockCounterClockwise } from "@phosphor-icons/react";
import { Card, Skeleton } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  type AppLocale,
  calendarDay,
  formatDate,
  formatNumber,
} from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { useCharacterHistory } from "./use-character-history";

const COLLAPSED_ROWS = 8;
const PAGE_ROWS = 30;

const headerClass =
  "px-3.5 py-1.5 text-[12px] font-medium text-ink-3 first:text-left";

/** Signed gain: deaths show as a loss instead of looking like a rest day. */
function formatGain(experience: number, locale: AppLocale): string {
  if (experience > 0) return `+${formatNumber(experience, locale)}`;
  if (experience < 0) return `−${formatNumber(-experience, locale)}`;
  return "—";
}

/** Daily XP log: the latest days first, expandable to the full history. */
export const ExperienceTable = () => {
  const t = useTranslations("CharacterPage");
  const locale = useLocale() as AppLocale;
  const { data, isLoading } = useGetCharacterData();
  const [visible, setVisible] = useState(COLLAPSED_ROWS);
  const history = useCharacterHistory(visible);

  if (isLoading) {
    return (
      <Card radius="lg" padding="md" className="space-y-2">
        <Skeleton className="h-6 w-40" />
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </Card>
    );
  }

  if (!data || data.experienceTable.length === 0) {
    return (
      <Card
        radius="lg"
        padding="lg"
        className="flex flex-col items-center gap-2 text-center"
      >
        <ClockCounterClockwise className="h-8 w-8 text-ink-4" />
        <span className="text-[13px] text-ink-3">
          {t("experienceTable.noExperience")}
        </span>
      </Card>
    );
  }

  const total = data.pagination.total;
  const rows = history.rows;
  const expanded = visible > COLLAPSED_ROWS;
  const canLoadMore = expanded && rows.length >= visible && visible < total;

  return (
    <section
      data-reveal=""
      aria-labelledby="xp-diary"
      className="rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="xp-diary"
          className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("diary.title")}
        </h2>
        {total > COLLAPSED_ROWS && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setVisible(expanded ? COLLAPSED_ROWS : PAGE_ROWS)}
            className="min-h-11 rounded-full bg-paper-3 px-3.5 text-[13px] text-ink"
          >
            {expanded
              ? t("diary.showLess")
              : t("diary.viewAll", { n: formatNumber(total, locale) })}
          </button>
        )}
      </div>

      <div className="mt-3.5 overflow-x-auto">
        <table className="w-full min-w-[520px] border-separate border-spacing-y-1 text-[14px] [font-variant-numeric:tabular-nums]">
          <thead>
            <tr>
              <th scope="col" className={`${headerClass} text-left`}>
                {t("diary.headers.date")}
              </th>
              <th scope="col" className={`${headerClass} text-right`}>
                {t("diary.headers.xp")}
              </th>
              <th scope="col" className={`${headerClass} text-right`}>
                {t("diary.headers.level")}
              </th>
              <th scope="col" className={`${headerClass} text-right`}>
                {t("diary.headers.total")}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.currentCycle && (
              <tr>
                <td className="rounded-l-xl px-3.5 py-[11px] text-ink-3">
                  {t("diary.today")}
                </td>
                <td
                  className={`px-3.5 py-[11px] text-right font-medium ${
                    data.currentCycle.experience > 0
                      ? "text-[var(--voc-text)]"
                      : "text-ink-3"
                  }`}
                >
                  {formatGain(data.currentCycle.experience, locale)}
                </td>
                <td className="px-3.5 py-[11px] text-right text-ink">
                  {formatNumber(data.currentCycle.level, locale)}
                </td>
                <td className="rounded-r-xl px-3.5 py-[11px] text-right text-ink-3">
                  {formatNumber(data.currentCycle.totalExperience, locale)}
                </td>
              </tr>
            )}
            {rows.map((day, index) => {
              const older = rows[index + 1];
              const leveledUp = older !== undefined && day.level > older.level;
              const stripe = index % 2 === 0 ? "bg-paper-3" : "";
              return (
                <tr key={day.dateKey}>
                  <td className={`${stripe} rounded-l-xl px-3.5 py-[11px]`}>
                    {formatDate(calendarDay(day.day), locale, {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    })}
                  </td>
                  <td
                    className={`${stripe} px-3.5 py-[11px] text-right font-medium ${
                      day.experience > 0
                        ? "text-[var(--voc-text)]"
                        : "text-ink-3"
                    }`}
                  >
                    {formatGain(day.experience, locale)}
                    {day.spanDays > 1 && (
                      <span className="ml-1.5 text-[12px] font-normal text-ink-3">
                        {t("diary.spanDays", { n: day.spanDays })}
                      </span>
                    )}
                  </td>
                  <td className={`${stripe} px-3.5 py-[11px] text-right`}>
                    <span
                      className={`rounded-full px-[9px] py-0.5 text-[13px] ${
                        leveledUp ? "" : "text-ink"
                      }`}
                      style={
                        leveledUp
                          ? {
                              background: "var(--voc-tint)",
                              color: "var(--voc-text)",
                            }
                          : undefined
                      }
                    >
                      {leveledUp ? "↑ " : ""}
                      {formatNumber(day.level, locale)}
                    </span>
                  </td>
                  <td
                    className={`${stripe} rounded-r-xl px-3.5 py-[11px] text-right text-ink-3`}
                  >
                    {formatNumber(day.totalExperience, locale)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canLoadMore && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            disabled={history.isLoadingMore}
            onClick={() => setVisible((value) => value + PAGE_ROWS)}
            className="min-h-11 rounded-full bg-paper-3 px-5 text-[14px] text-ink disabled:opacity-60"
          >
            {t("diary.loadMore")}
          </button>
        </div>
      )}
    </section>
  );
};
