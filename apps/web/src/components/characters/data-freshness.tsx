"use client";

import { WarningIcon } from "@phosphor-icons/react";
import { gainDay } from "@tibiarise/shared";
import { useFormatter, useTranslations } from "next-intl";
import {
  useGetCharacterData,
  useProgressionMetrics,
} from "@/queries/character-data.queries";

/**
 * When the profile last saw the character.
 *
 * Every progression figure on this page describes a window that ended at the
 * last observation, and the page previously had nowhere to say when that was.
 * A visitor could not tell a dormant character from a stalled ingest, while a
 * hero labelled "XP this month" summed a window seven weeks closed.
 */
export function DataFreshnessStamp() {
  const { metrics } = useProgressionMetrics();
  const t = useTranslations("CharacterPage.freshness");
  const format = useFormatter();

  if (!metrics) return null;

  if (!metrics.lastObservedAt) {
    return <div className="font-mono text-[12px] text-ink-3">{t("never")}</div>;
  }

  const observed = gainDay(metrics.lastObservedAt);

  return (
    <div
      className={`font-mono text-[12px] flex items-center gap-1.5 ${
        metrics.isStale ? "text-terra-text" : "text-ink-3"
      }`}
    >
      {metrics.isStale && (
        <WarningIcon size={12} weight="fill" aria-hidden="true" />
      )}
      <span>
        {t("lastSynced", {
          date: format.dateTime(observed, {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          }),
        })}
        {" · "}
        {format.relativeTime(observed, new Date())}
      </span>
    </div>
  );
}

/**
 * Shown only when the data is stale, so the figures below are read as history
 * rather than as the character's current state.
 */
export function DataFreshnessNotice() {
  const { data } = useGetCharacterData();
  const { metrics } = useProgressionMetrics();
  const t = useTranslations("CharacterPage.freshness");
  const format = useFormatter();

  if (
    !metrics?.isStale ||
    !metrics.lastObservedAt ||
    metrics.staleDays === null
  )
    return null;

  const observed = gainDay(metrics.lastObservedAt);

  return (
    <div
      role="status"
      className="mx-8 mt-[14px] flex items-start gap-2.5 rounded-sm border border-terra/40 bg-terra/10 px-4 py-3"
    >
      <WarningIcon
        size={15}
        weight="fill"
        className="mt-px shrink-0 text-terra-text"
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-ink">
          {t("staleTitle", { days: metrics.staleDays })}
        </p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-ink-3">
          {t("staleBody", {
            name: data?.character.name ?? "",
            date: format.dateTime(observed, {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
            }),
          })}
        </p>
      </div>
    </div>
  );
}
