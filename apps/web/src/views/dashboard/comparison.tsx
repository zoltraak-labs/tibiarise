"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { CharacterHeader } from "@/components/dashboard/personal/character-header";
import { DashboardDialogs } from "@/components/dashboard/personal/dialogs";
import { Gauge } from "@/components/dashboard/personal/progress";
import {
  Histogram,
  Neighbours,
  useRangeGroup,
} from "@/components/dashboard/personal/range";
import {
  Panel,
  PanelTitle,
  PRIMARY,
  SECONDARY,
  useFormat,
} from "@/components/dashboard/personal/shared";
import { Link } from "@/i18n/routing";
import type {
  PersonalDashboard,
  RangeData,
} from "@/models/personal-dashboard.model";

function History({ history }: { history: RangeData["history"] }) {
  const t = useTranslations("Dashboard.Personal.compare");
  const range = useTranslations("Dashboard.Personal.range");
  const format = useFormat();
  const rank = (share: number) =>
    share <= 0.5
      ? range("top", { percent: format.percent(share) })
      : format.percent(share);
  const first = history[0];
  const last = history[history.length - 1];
  if (history.length < 2 || !first || !last) {
    return <p className="mt-4 text-sm text-ink-2">{t("historyFew")}</p>;
  }
  const x = (index: number) => (index / (history.length - 1)) * 100;
  // A smaller share is a better place, so it sits higher.
  const worst = Math.max(...history.map((week) => week.share), 0.1);
  const y = (share: number) => 5 + (share / worst) * 90;

  return (
    <figure className="mt-4">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="h-[130px] w-full overflow-visible"
        aria-hidden="true"
      >
        <line
          x1="0"
          x2="100"
          y1={y(0.1)}
          y2={y(0.1)}
          className="stroke-ink-2"
          strokeDasharray="2 3"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={history.map((w, i) => `${x(i)},${y(w.share)}`).join(" ")}
          fill="none"
          className="stroke-brand"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption className="mt-2 flex justify-between gap-2 text-[11px] text-ink-2">
        <span>
          {t("then", { rank: rank(first.share), weeks: history.length })}
        </span>
        <span>{t("line")}</span>
        <span className="text-ink">{t("now", { rank: rank(last.share) })}</span>
      </figcaption>
    </figure>
  );
}

function Comparison({
  data,
  range,
}: {
  data: PersonalDashboard;
  range: RangeData;
}) {
  const t = useTranslations("Dashboard.Personal.compare");
  const top = useTranslations("Dashboard.Personal.range");
  const next = useTranslations("Dashboard.Personal.next");
  const [logging, setLogging] = useState(false);
  const format = useFormat();
  const group = useRangeGroup(range);
  const position = range.position as number;
  const { percentile, previous, cohortSize } = range;
  const delta =
    percentile !== null && previous?.percentile != null
      ? Math.round((previous.percentile - percentile) * 100)
      : 0;
  const ahead = range.neighbours.find((n) => n.slot === -1);
  const passMinutes =
    ahead && data.pace
      ? Math.ceil(((ahead.weeklyXp - range.weeklyXp + 1) * 60) / data.pace)
      : null;

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Panel aria-labelledby="week-position">
          <div className="flex items-center justify-between gap-3">
            <h2 id="week-position" className="text-[13px] text-ink-2">
              {t("week")}
            </h2>
            {delta !== 0 && (
              <span className="rounded-full bg-brand-tint px-3 py-1 text-xs text-brand-text">
                {t("points", { delta: delta > 0 ? `+${delta}` : delta })}
              </span>
            )}
          </div>
          <p className="mt-2 text-[52px] font-semibold leading-none tracking-[-0.02em] text-ink sm:text-[64px]">
            {percentile !== null
              ? top("top", { percent: format.percent(percentile) })
              : `${format.number(position)}º`}
          </p>
          <p className="mt-2 text-sm text-ink-2">
            {t("between", {
              position: format.number(position),
              size: format.number(cohortSize),
              ...group,
            })}
          </p>
          <Histogram range={range} className="mt-6 h-[230px]" />
          <div
            aria-hidden="true"
            className="mt-3 flex justify-between text-[11px] text-ink-2"
          >
            <span>{t("less")}</span>
            <span>{t("more")}</span>
          </div>
        </Panel>
        <Panel aria-labelledby="near">
          <PanelTitle
            id="near"
            title={t("near")}
            subtitle={t("nearSubtitle")}
          />
          <div className="mt-4">
            <Neighbours data={data} range={range} slots={() => true} />
          </div>
          {ahead && passMinutes !== null && passMinutes > 0 && (
            <p className="mt-4 rounded-[18px] bg-paper-3 p-4 text-[13px] text-ink">
              {t("pass", {
                time:
                  passMinutes < 60
                    ? next("minutes", { count: passMinutes })
                    : format.duration(passMinutes),
                name: ahead.name,
              })}
            </p>
          )}
        </Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        {/* Only metrics with data for the group are listed. */}
        <Panel aria-labelledby="numbers">
          <PanelTitle
            id="numbers"
            title={t("numbers")}
            subtitle={t("median")}
          />
          <dl className="mt-4 grid min-h-[52px] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 sm:grid-cols-[9rem_6rem_1fr_5rem]">
            <dt className="text-sm text-ink-2">{t("weekXp")}</dt>
            <dd className="text-sm font-medium tabular-nums text-ink">
              {format.xp(range.weeklyXp)}
            </dd>
            <dd className="hidden sm:block">
              <Gauge change={1 - (2 * position) / cohortSize} />
            </dd>
            <dd className="text-right text-sm font-medium text-brand-text">
              {percentile !== null
                ? top("top", { percent: format.percent(percentile) })
                : `${format.number(position)}º`}
            </dd>
          </dl>
        </Panel>
        <Panel aria-labelledby="history">
          <PanelTitle id="history" title={t("history")} />
          <History history={range.history} />
          <button
            type="button"
            onClick={() => setLogging(true)}
            className={`${PRIMARY} mt-5 w-full`}
          >
            {next("register")}
          </button>
          <DashboardDialogs
            open={logging ? "hunt" : null}
            onClose={() => setLogging(false)}
            characterId={data.character.id}
            level={data.level}
            xpRange={null}
          />
        </Panel>
      </div>
    </>
  );
}

export function ComparisonView({ data }: { data: PersonalDashboard }) {
  const t = useTranslations("Dashboard.Personal.compare");
  const rangeText = useTranslations("Dashboard.Personal.range");
  const { range } = data;
  const ready =
    range && range !== "error" && !range.insufficient && range.position;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-12 sm:px-8">
      <CharacterHeader
        characters={data.characters}
        character={data.character}
      />
      <h2 className="sr-only">{t("title")}</h2>
      {ready ? (
        <Comparison data={data} range={range} />
      ) : (
        <Panel>
          <p className="text-sm text-ink-2">
            {range === "error"
              ? rangeText("error")
              : range?.insufficient
                ? rangeText("insufficient")
                : t("unavailable")}
          </p>
          <Link href="/dashboard" className={`${SECONDARY} mt-4`}>
            {t("back")}
          </Link>
        </Panel>
      )}
    </div>
  );
}
