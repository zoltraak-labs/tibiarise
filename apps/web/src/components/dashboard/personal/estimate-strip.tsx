"use client";

import { lastServerSaveDay } from "@tibiarise/shared";
import { useTranslations } from "next-intl";
import type { PersonalDashboard } from "@/models/personal-dashboard.model";
import { CHIP, useFormat } from "./shared";

/** Keeps what tibia.com confirmed apart from what the site estimates. */
export function EstimateStrip({
  data,
  onExact,
}: {
  data: PersonalDashboard;
  onExact: () => void;
}) {
  const t = useTranslations("Dashboard.Personal.estimate");
  const format = useFormat();
  const outside = data.outside;
  if (!outside) return null;
  const read = outside.reading === "today";
  const level = format.number(data.level);
  const readDay = format.day(lastServerSaveDay(new Date(outside.confirmedAt)));

  return (
    <div className="mt-6 flex flex-col gap-3 rounded-[20px] bg-paper-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-10">
      <p className="relative pl-4">
        <span
          aria-hidden="true"
          className={`absolute left-0 top-1.5 size-2 rounded-full ${read ? "bg-brand" : "bg-ink-2"}`}
        />
        <span className="block text-[13px] font-medium text-ink">
          {read
            ? t("confirmed", { level })
            : t("confirmedOn", { level, date: readDay })}
        </span>
        <span className="block text-xs text-ink-2" suppressHydrationWarning>
          {read
            ? t("readToday", { time: format.time(outside.confirmedAt) })
            : t(outside.reading === "failed" ? "failed" : "pending")}
        </span>
      </p>
      <p className="relative pl-4">
        <span
          aria-hidden="true"
          className="absolute left-0 top-1.5 size-2 rounded-full border-[1.5px] border-brand"
        />
        <span className="block text-[13px] font-medium text-ink">
          {t("xp", { xp: format.xp(data.xp) })}
        </span>
        <span className="block text-xs text-ink-2">
          {outside.exactAt
            ? t("fromExact", {
                date: format.day(outside.exactAt.slice(0, 10)),
              })
            : t("fromHunts")}
        </span>
      </p>
      <button
        type="button"
        onClick={onExact}
        className={`${CHIP} border border-line sm:ml-auto`}
      >
        {t("enter")}
      </button>
    </div>
  );
}
