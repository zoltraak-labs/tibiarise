"use client";

import { BADGE_TIER_ORDER, type NextStep } from "@tibiarise/shared";
import { AchievementBadge, ProgressBar } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { PersonalDashboard } from "@/models/personal-dashboard.model";
import { BADGE_GLYPHS } from "@/utils/badge-glyphs";
import { LevelChart, WeekChart } from "./charts";
import { Panel, PRIMARY, SECONDARY, useFormat } from "./shared";

/** Badge and tier names live with the character page's messages. */
function useBadgeNames() {
  const t = useTranslations("CharacterPage.header");
  return {
    badge: (id: string) => t(`badges.${id}` as "badges.elite"),
    tier: (id: string) => t(`tiers.${id}` as "tiers.novato"),
  };
}

function useStepCopy(data: PersonalDashboard, step: NextStep) {
  const t = useTranslations("Dashboard.Personal.next");
  const format = useFormat();
  const names = useBadgeNames();

  const approx = (value: string) =>
    step.estimated ? t("approx", { value }) : value;
  const xp = step.xpMissing === null ? null : approx(format.xp(step.xpMissing));
  const time =
    step.minutesMissing === null ? null : format.duration(step.minutesMissing);
  const rate = data.pace === null ? null : format.xp(data.pace);

  const title = (() => {
    switch (step.kind) {
      case "next-level": {
        const back = data.lostLevel ? "back" : "next";
        const level = format.number(step.targetLevel);
        return time
          ? t(`title.${back}LevelTime`, { time, level })
          : t(`title.${back}LevelXp`, { xp: xp ?? "", level });
      }
      case "best-week":
        return time
          ? t("title.bestWeekTime", { time })
          : t("title.bestWeekXp", { xp: xp ?? "" });
      case "goal": {
        const level = format.number(step.targetLevel ?? data.goal.level);
        return time
          ? t("title.goalTime", { time, level })
          : t("title.goalXp", { xp: xp ?? "", level });
      }
      case "achievement": {
        const values = {
          badge: names.badge(step.badgeId),
          tier: names.tier(step.tier),
        };
        return time
          ? t("title.achievementTime", { ...values, time })
          : t("title.achievement", values);
      }
      case "streak":
        return t("title.streak", { days: step.days });
    }
  })();

  const body = (() => {
    if (step.kind === "streak") {
      return t("body.streak", {
        milestone: step.milestone,
        tier: names.tier(step.tier),
      });
    }
    if (xp === null) return t("body.progress");
    if (!rate || step.minutesMissing === null) {
      const paced = data.hunts.paced;
      return paced < 3 ? t("body.noPace", { count: 3 - paced }) : xp;
    }
    return step.minutesMissing <= data.minutesToSave
      ? t("body.fits", { xp, rate })
      : t("body.pace", { xp, rate });
  })();

  return { title, body };
}

function Hero({
  data,
  step,
  onOther,
  onHunt,
  onGoal,
  strip,
}: {
  data: PersonalDashboard;
  step: NextStep;
  onOther: (() => void) | null;
  onHunt: () => void;
  onGoal: () => void;
  strip: React.ReactNode;
}) {
  const t = useTranslations("Dashboard.Personal.next");
  const { title, body } = useStepCopy(data, step);

  return (
    <Panel aria-labelledby="next-step">
      <div className="grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-12">
        <div aria-live="polite">
          <p className="text-[13px] font-medium text-brand-text">
            {t("eyebrow")}
          </p>
          <h2
            id="next-step"
            className="mt-2 text-balance text-[28px] font-semibold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[42px]"
          >
            {title}
          </h2>
          <p className="mt-3 max-w-[46ch] text-[15px] text-ink-2">{body}</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={onHunt} className={PRIMARY}>
              {t("register")}
            </button>
            {onOther && (
              <button type="button" onClick={onOther} className={SECONDARY}>
                {t("other")}
              </button>
            )}
          </div>
        </div>
        {data.weekXp ? (
          <WeekChart
            days={data.weekXp.days}
            today={data.today}
            record={data.weekXp.record}
            missing={
              step.kind === "best-week" || step.kind === "next-level"
                ? step.xpMissing
                : null
            }
          />
        ) : data.levelDays ? (
          <LevelChart
            days={data.levelDays}
            goal={data.goal.level}
            onGoal={onGoal}
          />
        ) : null}
      </div>
      {strip}
    </Panel>
  );
}

function Tile({
  mark,
  title,
  body,
  progress,
  onClick,
}: {
  mark: React.ReactNode;
  title: string;
  body: string;
  progress: number;
  onClick?: () => void;
}) {
  const content = (
    <>
      {mark}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-ink">{title}</span>
        <span className="block text-[13px] text-ink-2">{body}</span>
        <span className="mt-2 block">
          <ProgressBar
            value={progress}
            label={title}
            height={8}
            color="var(--brand)"
          />
        </span>
      </span>
    </>
  );
  const className =
    "flex items-center gap-4 rounded-[20px] bg-paper-2 p-4 text-left shadow-[var(--shadow)] dark:bg-paper-3";
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${className} cursor-pointer`}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

const Mark = ({ children }: { children: React.ReactNode }) => (
  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-tint text-sm font-semibold text-brand-text">
    {children}
  </span>
);

/** One secondary suggestion. */
function StepTile({
  data,
  step,
  onGoal,
}: {
  data: PersonalDashboard;
  step: NextStep;
  onGoal: () => void;
}) {
  const t = useTranslations("Dashboard.Personal.card");
  const format = useFormat();
  const names = useBadgeNames();
  const time =
    step.minutesMissing === null ? null : format.duration(step.minutesMissing);
  const missing = (xpMissing: number) =>
    time
      ? t("missingTime", { xp: format.xp(xpMissing), time })
      : t("missing", { xp: format.xp(xpMissing) });
  const badge = (
    id: keyof typeof BADGE_GLYPHS,
    next: (typeof BADGE_TIER_ORDER)[number],
    label: string,
  ) => {
    const held = BADGE_TIER_ORDER[BADGE_TIER_ORDER.indexOf(next) - 1] ?? "none";
    return (
      <AchievementBadge
        glyph={BADGE_GLYPHS[id]}
        tier={held}
        locked={held === "none"}
        size={48}
        label={label}
      />
    );
  };

  switch (step.kind) {
    case "goal": {
      const level = format.number(step.targetLevel ?? data.goal.level);
      const { days } = data.goal;
      const forecast = days
        ? new Date(new Date(data.now).getTime() + days * 86_400_000)
        : null;
      return (
        <Tile
          mark={<Mark>{level}</Mark>}
          title={
            days
              ? t(data.estimated ? "levelInAbout" : "levelInDays", {
                  level,
                  days,
                })
              : t("levelsLeft", {
                  level,
                  count: (step.targetLevel ?? data.goal.level) - data.level,
                })
          }
          body={
            forecast && !data.estimated
              ? t("forecast", { date: format.longDay(forecast) })
              : data.levelsInMonth
                ? t("gained", { count: data.levelsInMonth })
                : t("goalHint")
          }
          progress={data.goal.progress}
          onClick={onGoal}
        />
      );
    }
    case "next-level":
      return (
        <Tile
          mark={<Mark>{format.number(step.targetLevel)}</Mark>}
          title={t("levelsLeft", {
            level: format.number(step.targetLevel),
            count: 1,
          })}
          body={missing(step.xpMissing ?? 0)}
          progress={data.goal.progress}
        />
      );
    case "best-week": {
      const share = Math.max(0, step.weeklyXp / step.recordXp);
      return (
        <Tile
          mark={<Mark>{format.percent(share)}</Mark>}
          title={t("bestWeek")}
          body={missing(step.xpMissing ?? 0)}
          progress={share}
        />
      );
    }
    case "achievement": {
      const name = names.badge(step.badgeId);
      const tier = names.tier(step.tier);
      const percentile = step.threshold < 1;
      return (
        <Tile
          mark={badge(step.badgeId, step.tier, name)}
          title={t("near", { badge: name, tier })}
          body={
            percentile
              ? t("topNeeded", { percent: format.percent(step.threshold) })
              : step.xpMissing !== null
                ? missing(step.xpMissing)
                : t("valueOf", {
                    value: format.xp(step.current),
                    threshold: format.xp(step.threshold),
                  })
          }
          progress={data.achievement?.progress ?? 0}
        />
      );
    }
    case "streak":
      return (
        <Tile
          mark={badge("sem_intervalo", step.tier, names.badge("sem_intervalo"))}
          title={t("streak", { days: step.days })}
          body={t("streakNext", {
            milestone: step.milestone,
            tier: names.tier(step.tier),
          })}
          progress={step.days / step.milestone}
        />
      );
  }
}

/** Outside the highscores the streak is unknown: the week's hunts stand in. */
function HuntsTile({ data }: { data: PersonalDashboard }) {
  const t = useTranslations("Dashboard.Personal.card");
  const { thisWeek, lastWeek } = data.hunts;
  const more = lastWeek - thisWeek;
  return (
    <Tile
      mark={<Mark>{thisWeek}</Mark>}
      title={t("huntsWeek", { count: thisWeek })}
      body={more > 0 ? t("huntsMatch", { count: more }) : t("huntsBeat")}
      progress={lastWeek ? thisWeek / lastWeek : thisWeek ? 1 : 0}
    />
  );
}

export function Suggestions({
  data,
  onHunt,
  onGoal,
  strip,
}: {
  data: PersonalDashboard;
  onHunt: () => void;
  onGoal: () => void;
  strip: React.ReactNode;
}) {
  const t = useTranslations("Dashboard.Personal.next");
  const [index, setIndex] = useState(0);
  const { steps } = data;
  const main = steps[index % Math.max(steps.length, 1)];
  const others = steps.length
    ? Array.from(
        { length: Math.min(3, steps.length - 1) },
        (_, i) => steps[(index + i + 1) % steps.length],
      )
    : [];

  return (
    <>
      {main ? (
        <Hero
          data={data}
          step={main}
          onOther={
            steps.length > 1 ? () => setIndex((value) => value + 1) : null
          }
          onHunt={onHunt}
          onGoal={onGoal}
          strip={strip}
        />
      ) : (
        <Panel>
          <p className="text-lg font-semibold text-ink">{t("none")}</p>
          <button type="button" onClick={onHunt} className={`${PRIMARY} mt-4`}>
            {t("register")}
          </button>
          {strip}
        </Panel>
      )}
      <div className="grid gap-4 empty:hidden md:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
        {others.map((step) => (
          <StepTile key={step.kind} data={data} step={step} onGoal={onGoal} />
        ))}
        {!data.highscore && others.length < 3 && <HuntsTile data={data} />}
      </div>
    </>
  );
}
