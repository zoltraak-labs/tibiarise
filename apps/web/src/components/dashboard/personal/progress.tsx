"use client";

import { addDays } from "@tibiarise/shared";
import { useTranslations } from "next-intl";
import type { PlaceLabel, SelfMetric } from "@/domains/dashboard/hunts";
import { PLACE_MIN_HUNTS } from "@/domains/dashboard/hunts";
import { weekStartOf } from "@/domains/dashboard/series";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { PersonalDashboard } from "@/models/personal-dashboard.model";
import { MonthChart } from "./charts";
import { CHIP, Panel, PanelTitle, SECONDARY, useFormat } from "./shared";

export function MonthCard({ data }: { data: PersonalDashboard }) {
  const t = useTranslations("Dashboard.Personal.month");
  const format = useFormat();
  const month = data.month;
  if (!month || month.days.every((d) => d.value === null)) return null;

  const stats = [
    { label: t("total"), value: format.xp(month.total), extra: null },
    { label: t("average"), value: format.xp(month.average), extra: null },
    {
      label: t("best"),
      value: month.best ? format.xp(month.best.value) : "-",
      extra: month.best ? format.day(month.best.day) : null,
    },
    {
      label: t("days"),
      value: format.number(month.activeDays),
      extra: t("ofDays", { count: month.days.length }),
    },
  ];

  return (
    <Panel aria-labelledby="month">
      <PanelTitle id="month" title={t("title")} subtitle={t("subtitle")} />
      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_180px] lg:items-end">
        <dl className="order-first grid grid-cols-2 gap-3 lg:order-last lg:grid-cols-1">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-xs text-ink-2">{stat.label}</dt>
              <dd className="text-[22px] font-semibold tracking-[-0.01em] text-ink">
                {stat.value}
                {stat.extra && (
                  <span className="ml-1.5 text-xs font-normal text-ink-2">
                    {stat.extra}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
        <MonthChart days={month.days} weekStart={weekStartOf(data.today)} />
      </div>
    </Panel>
  );
}

/** A row's dot sits right of the grey average when the week is above it. */
export function Gauge({ change }: { change: number | null }) {
  const at =
    change === null ? null : 50 + Math.max(-1, Math.min(1, change)) * 45;
  return (
    <span aria-hidden="true" className="relative block h-2.5">
      <span className="absolute inset-x-0 top-1 h-[3px] rounded-full bg-paper-4" />
      {at !== null && (
        <>
          <span className="absolute left-1/2 top-[1px] size-2 -translate-x-1/2 rounded-full bg-ink-2" />
          <span
            className="absolute top-0 size-2.5 -translate-x-1/2 rounded-full bg-brand"
            style={{ left: `${at}%` }}
          />
        </>
      )}
    </span>
  );
}

function SelfCard({ data }: { data: PersonalDashboard }) {
  const t = useTranslations("Dashboard.Personal.self");
  const format = useFormat();
  const value = ({ key, value: raw }: SelfMetric) => {
    if (raw === null) return "-";
    if (key === "xpPerHour") return format.xp(raw);
    if (key === "profitPerHour") return format.gold(raw);
    if (key === "minutes") return format.duration(Math.round(raw));
    if (key === "levels") return raw > 0 ? `+${raw}` : String(raw);
    return format.number(raw);
  };

  return (
    <Panel aria-labelledby="self" className="lg:col-span-2">
      <PanelTitle id="self" title={t("title")} subtitle={t("subtitle")} />
      <dl className="mt-4">
        {data.hunts.self.map((metric) => (
          <div
            key={metric.key}
            className="grid min-h-[52px] grid-cols-[minmax(0,1fr)_auto_4.5rem] items-center gap-3 sm:grid-cols-[9rem_6rem_1fr_4.5rem]"
          >
            <dt className="text-sm text-ink-2">{t(metric.key)}</dt>
            <dd className="text-sm font-medium tabular-nums text-ink">
              {value(metric)}
            </dd>
            <dd className="hidden sm:block">
              <Gauge change={metric.change} />
            </dd>
            <dd
              className={cn(
                "text-right text-sm font-medium tabular-nums",
                (metric.change ?? 0) < 0 ? "text-danger" : "text-brand-text",
              )}
            >
              {metric.change === null
                ? "-"
                : format.signedPercent(metric.change)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-ink-2">
        {t(data.hunts.self.some((m) => m.change === null) ? "noteFew" : "note")}
      </p>
    </Panel>
  );
}

function RecordsCard({ data }: { data: PersonalDashboard }) {
  const t = useTranslations("Dashboard.Personal.records");
  const format = useFormat();
  const { records } = data.hunts;
  const where = (record: { name: string; day: string }) =>
    `${record.name.trim() || t("unnamed")}, ${format.day(record.day)}`;

  const rows = [
    records.xpPerHour && {
      label: t("xpPerHour"),
      detail: where(records.xpPerHour),
      value: format.xp(records.xpPerHour.value),
    },
    records.profit && {
      label: t("profit"),
      detail: where(records.profit),
      value: `+${format.gold(records.profit.value)}`,
    },
    records.levels && {
      label: t("levels"),
      detail: t("week", {
        from: format.day(records.levels.weekStart),
        to: format.day(addDays(records.levels.weekStart, 6)),
      }),
      value: `+${records.levels.levels}`,
    },
    records.minutes && {
      label: t("minutes"),
      detail: where(records.minutes),
      value: format.duration(records.minutes.value),
    },
  ].filter((row) => !!row);

  return (
    <Panel aria-labelledby="records">
      <PanelTitle id="records" title={t("title")} subtitle={t("subtitle")} />
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-ink-2">{t("empty")}</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {rows.map((row) => (
            <li
              key={row.label}
              className="flex items-center justify-between gap-3 rounded-[18px] bg-paper-3 px-4 py-3"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">
                  {row.label}
                </span>
                <span className="block truncate text-xs text-ink-2">
                  {row.detail}
                </span>
              </span>
              <span className="text-base font-semibold tabular-nums text-ink">
                {row.value}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Outside the highscores the character only compares with itself. */
export function SelfSection({ data }: { data: PersonalDashboard }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <SelfCard data={data} />
      <RecordsCard data={data} />
    </div>
  );
}

const TAGS: Record<PlaceLabel, string> = {
  bestXp: "bg-brand-tint text-brand-text",
  balance: "bg-gold-tint text-gold-text",
  bestProfit: "bg-[var(--voc-druid-tint)] text-[var(--voc-druid-text)]",
  weakest: "bg-paper-4 text-ink-2",
};

export function PlacesCard({ data }: { data: PersonalDashboard }) {
  const t = useTranslations("Dashboard.Personal.places");
  const format = useFormat();
  const { places, total } = data.hunts;
  const need = PLACE_MIN_HUNTS - total;
  const columns =
    "sm:grid-cols-[minmax(0,1fr)_6rem_6rem_6rem_10rem] sm:items-center";

  return (
    <Panel aria-labelledby="places">
      <PanelTitle
        id="places"
        title={t("title")}
        subtitle={t("subtitle")}
        action={
          <Link
            href="/dashboard/profit-manager"
            className={cn(CHIP, "hidden shrink-0 sm:inline-flex")}
          >
            {t("all")}
          </Link>
        }
      />
      {need > 0 || places.length === 0 ? (
        <div className="mt-5 rounded-[20px] bg-paper-3 p-6 text-center">
          <p className="text-base font-semibold text-ink">
            {need > 0 ? t("need", { count: need }) : t("noNames")}
          </p>
          <p className="mt-1 text-sm text-ink-2">{t("needHint")}</p>
        </div>
      ) : (
        <div className="mt-5">
          <div
            aria-hidden="true"
            className={cn(
              "hidden gap-3 px-4 pb-2 text-right text-xs text-ink-2 sm:grid",
              columns,
            )}
          >
            <span className="text-left">{t("hunt")}</span>
            <span>{t("xp")}</span>
            <span>{t("profit")}</span>
            <span>{t("sessions")}</span>
            <span>{t("tag")}</span>
          </div>
          <ul className="flex flex-col gap-2 sm:gap-0">
            {places.map((place) => (
              <li
                key={place.name}
                className={cn(
                  "grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 rounded-[18px] bg-paper-3 px-4 py-3 sm:bg-transparent sm:odd:bg-paper-3",
                  columns,
                )}
              >
                <span className="truncate text-sm font-medium text-ink">
                  {place.name}
                </span>
                <span className="col-start-2 row-start-1 justify-self-end sm:col-start-5">
                  {place.label && (
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-medium",
                        TAGS[place.label],
                      )}
                    >
                      {t(place.label)}
                    </span>
                  )}
                </span>
                <span className="col-span-2 flex gap-4 text-[13px] tabular-nums sm:contents">
                  <span className="text-ink sm:col-start-2 sm:row-start-1 sm:text-right">
                    {place.xpPerHour === null
                      ? "-"
                      : format.xp(place.xpPerHour)}
                    <span className="sm:hidden"> {t("xp")}</span>
                  </span>
                  <span className="text-ink sm:col-start-3 sm:row-start-1 sm:text-right">
                    {place.profitPerHour > 0 && "+"}
                    {format.gold(place.profitPerHour)}
                    <span className="sm:hidden">/h</span>
                  </span>
                  <span className="text-ink-2 sm:col-start-4 sm:row-start-1 sm:text-right">
                    {t("sessionCount", { count: place.sessions })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Link
        href="/dashboard/profit-manager"
        className={cn(SECONDARY, "mt-3 w-full sm:hidden")}
      >
        {t("all")}
      </Link>
    </Panel>
  );
}
