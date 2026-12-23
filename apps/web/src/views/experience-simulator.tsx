"use client";

import { useQuery } from "@tanstack/react-query";
import { ActiveIndicator, ProfileFrame, VocationAvatar } from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { CountUp } from "@/components/shared/count-up";
import { TOOL_PAGE_CLASS, ToolHeader } from "@/components/tools/tool-header";
import { trackToolUsedOnce } from "@/lib/analytics";
import {
  type AppLocale,
  formatCompact,
  formatDate,
  formatNumber,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CharacterData } from "@/models/character-data.model";
import { getCharacterData } from "@/queries/character-data.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";
import { levelExperience } from "@/utils/level-formulae";

type Pace = "history" | "daily" | "manual";

const DAY_MS = 86_400_000;
const FRAUNCES = { fontVariationSettings: "'SOFT' 100, 'opsz' 144" };
const MILESTONE_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 250, 500, 1000];

const xpAt = (level: number) => Math.max(0, Math.round(levelExperience(level)));

/** Default goal: the next round hundred above the current level. */
const defaultGoal = (level: number) => Math.ceil((level + 1) / 100) * 100;

/** Past this the date overflows and the estimate stops meaning anything. */
const MAX_DAYS = 36_500;

const daysFor = (xp: number, perDay: number) =>
  perDay > 0 ? Math.max(0, Math.ceil(xp / perDay)) : null;

/** Up to four levels between current and goal, on a round step, ending at the goal. */
function milestoneLevels(current: number, goal: number) {
  const span = goal - current;
  if (span <= 0) return [];
  const step =
    MILESTONE_STEPS.find((candidate) => span / candidate <= 4) ??
    Math.ceil(span / 4);
  const levels: number[] = [];
  for (
    let level = Math.floor(current / step) * step + step;
    level < goal;
    level += step
  ) {
    levels.push(level);
  }
  return [...levels.slice(0, 3), goal];
}

/** Whole numbers only; empty input stays empty so the user can retype. */
const digitsOnly = (value: string) => value.replace(/\D/g, "");

export default function ExperienceSimulatorView() {
  const t = useTranslations("ExperienceSimulatorPage");
  const tools = useTranslations("ToolsPage");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const { data: myCharacters } = useGetUserCharacters(
    session?.user?.email ?? "",
  );
  const [accountIndex, setAccountIndex] = useState(0);
  const [lookupInput, setLookupInput] = useState("");
  /** Name typed by the visitor; it wins over the account's character. */
  const [lookupName, setLookupName] = useState("");
  const accountCharacter = myCharacters?.length
    ? myCharacters[accountIndex % myCharacters.length]
    : undefined;

  const sourceName = lookupName || accountCharacter?.name || "";

  // Same query key as the character page, so the cache is shared.
  const {
    data: history,
    isFetching: searching,
    isError: lookupFailed,
  } = useQuery<CharacterData>({
    queryKey: ["character", sourceName.toLowerCase(), 1],
    queryFn: () => getCharacterData(sourceName.toLowerCase(), 1),
    enabled: !!sourceName,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });

  // Averages over the last 30 tracked days.
  const pace = useMemo(() => {
    const rows = (history?.experienceTable ?? []).slice(0, 30);
    if (rows.length === 0) return null;
    const gained = rows.reduce(
      (sum, row) => sum + Math.max(0, row.experience),
      0,
    );
    const activeDays = rows.filter((row) => row.experience > 0).length;
    if (gained <= 0) return null;
    return {
      allDays: Math.round(gained / rows.length),
      activeDays: Math.round(gained / Math.max(1, activeDays)),
    };
  }, [history]);

  const latest = history?.experienceTable?.[0];
  const accountLevel =
    history?.character.level ??
    (lookupName ? undefined : accountCharacter?.level);
  const source = history
    ? {
        name: history.character.name,
        vocation: history.character.vocation,
        photoUrl: history.character.images?.avatarUrl ?? null,
      }
    : lookupName
      ? undefined
      : accountCharacter;

  const [currentInput, setCurrentInput] = useState("300");
  const [goalInput, setGoalInput] = useState("400");
  const [manualXpInput, setManualXpInput] = useState("50000000");
  const [mode, setMode] = useState<Pace>("manual");

  // Prefill from the signed-in character once its history arrives.
  useEffect(() => {
    if (!accountLevel) return;
    setCurrentInput(String(accountLevel));
    setGoalInput(String(defaultGoal(accountLevel)));
  }, [accountLevel]);

  useEffect(() => {
    if (pace) {
      setMode("history");
      setManualXpInput(String(pace.allDays));
    } else {
      setMode("manual");
    }
  }, [pace]);

  const currentLevel = Math.max(1, Number(currentInput) || 1);
  const goalLevel = Math.max(currentLevel, Number(goalInput) || currentLevel);

  // The latest snapshot gives the exact XP inside the current level.
  const currentXp =
    latest && latest.level === currentLevel && latest.totalExperience > 0
      ? latest.totalExperience
      : xpAt(currentLevel);
  const nextLevelXp = xpAt(currentLevel + 1);
  const levelProgress = Math.min(
    99,
    Math.max(
      0,
      Math.floor(
        ((currentXp - xpAt(currentLevel)) /
          Math.max(1, nextLevelXp - xpAt(currentLevel))) *
          100,
      ),
    ),
  );
  const hasExactXp = currentXp !== xpAt(currentLevel);

  const perDay =
    mode === "history" && pace
      ? pace.allDays
      : mode === "daily" && pace
        ? pace.activeDays
        : Number(manualXpInput) || 0;

  const remainingXp = Math.max(0, xpAt(goalLevel) - currentXp);
  const levelsToGo = goalLevel - currentLevel;
  const days = daysFor(remainingXp, perDay);
  const now = Date.now();
  const tooFar = days !== null && days > MAX_DAYS;
  const dateIn = (n: number) =>
    n > MAX_DAYS
      ? "—"
      : formatDate(now + n * DAY_MS, locale, {
          day: "numeric",
          month: "short",
          year: "numeric",
        });

  // The comparison tile shows the other rhythm from the history.
  const comparison = pace
    ? mode === "daily"
      ? { label: t("result.historyPace"), perDay: pace.allDays }
      : { label: t("result.everyDay"), perDay: pace.activeDays }
    : null;
  const comparisonDays = comparison
    ? daysFor(remainingXp, comparison.perDay)
    : null;

  const milestones = milestoneLevels(currentLevel, goalLevel).map((level) => {
    const n = daysFor(Math.max(0, xpAt(level) - currentXp), perDay);
    return { level, days: n, isGoal: level === goalLevel };
  });

  const xpHint =
    mode === "history"
      ? t("form.dailyExperience.hintHistory")
      : mode === "daily"
        ? t("form.dailyExperience.hintDaily")
        : t("form.dailyExperience.hint");

  const paceOptions: { value: Pace; label: string }[] = [
    { value: "history", label: t("pace.history") },
    { value: "daily", label: t("pace.daily") },
    { value: "manual", label: t("pace.manual") },
  ];

  const fields = [
    {
      id: "sim-current",
      label: t("form.currentLevel.label"),
      value: currentInput,
      onChange: (value: string) => {
        trackToolUsedOnce("xp_simulator");
        setCurrentInput(value);
      },
      unit: t("units.level"),
      hint:
        hasExactXp && levelsToGo >= 0
          ? t("form.currentLevel.progress", {
              pct: levelProgress,
              next: currentLevel + 1,
            })
          : t("form.currentLevel.hint"),
    },
    {
      id: "sim-goal",
      label: t("form.goalLevel.label"),
      value: goalInput,
      onChange: (value: string) => {
        trackToolUsedOnce("xp_simulator");
        setGoalInput(value);
      },
      unit: t("units.level"),
      hint:
        levelsToGo > 0
          ? t("form.goalLevel.remaining", { count: levelsToGo })
          : t("form.goalLevel.error"),
    },
  ];

  const tile = "rounded-[18px] bg-paper-3 px-4 py-3.5";
  const tileValue =
    "font-display text-[24px] font-semibold leading-tight tracking-[-0.015em] text-ink";

  return (
    <div className={TOOL_PAGE_CLASS}>
      <ToolHeader
        backLabel={tools("heading")}
        title={t("heading")}
        description={t("tagline")}
      />

      <div className="flex flex-wrap items-start gap-4">
        <section
          aria-labelledby="sim-params"
          className="flex min-w-0 flex-[1_1_360px] flex-col gap-3.5 rounded-[32px] bg-paper-2 p-[22px] shadow-[var(--shadow)]"
        >
          <h2 id="sim-params" className="text-[15px] font-semibold text-ink">
            {t("form.panelTitle")}
          </h2>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              const name = lookupInput.trim();
              if (name.length < 2) return;
              trackToolUsedOnce("xp_simulator");
              setLookupName(name);
            }}
            className="flex h-[50px] items-center rounded-full bg-paper-3 pl-4 pr-[3px] focus-within:ring-2 focus-within:ring-brand"
          >
            <input
              aria-label={t("lookup.label")}
              aria-invalid={(lookupName && lookupFailed) || undefined}
              placeholder={t("lookup.placeholder")}
              value={lookupInput}
              onChange={(event) => setLookupInput(event.target.value)}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-3 sm:text-[14px]"
            />
            <button
              type="submit"
              disabled={Boolean(lookupName) && searching}
              className="press h-11 shrink-0 rounded-full bg-paper-2 px-4 text-[13px] font-medium text-ink disabled:opacity-60"
            >
              {lookupName && searching
                ? t("lookup.loading")
                : t("lookup.submit")}
            </button>
          </form>
          {lookupName && lookupFailed && (
            <p role="alert" className="text-[13px] text-danger">
              {t("lookup.notFound")}
            </p>
          )}

          {source && (
            <div className="flex items-center gap-3 rounded-[18px] bg-paper-3 px-3 py-2.5">
              <ProfileFrame tier="none" size={40}>
                <VocationAvatar
                  vocation={source.vocation}
                  name={source.name}
                  photoUrl={source.photoUrl}
                  size="fill"
                />
              </ProfileFrame>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-ink">
                  {source.name}
                </span>
                <span className="block text-[12px] text-ink-3">
                  {pace ? t("account.fromHistory") : t("account.noHistory")}
                </span>
              </span>
              {!lookupName && (myCharacters?.length ?? 0) > 1 && (
                <button
                  type="button"
                  onClick={() => setAccountIndex((i) => i + 1)}
                  className="press min-h-11 rounded-full bg-paper-2 px-3 text-[12px] text-ink hover:opacity-80 sm:min-h-8"
                >
                  {t("account.swap")}
                </button>
              )}
            </div>
          )}

          {fields.map((field) => (
            <div key={field.id} className="flex flex-col gap-1.5">
              <label htmlFor={field.id} className="text-[13px] text-ink-3">
                {field.label}
              </label>
              <span className="flex h-[50px] cursor-text items-center rounded-2xl bg-paper-3 px-4 transition-colors hover:bg-paper-4 focus-within:bg-paper-4 focus-within:ring-2 focus-within:ring-brand">
                <input
                  id={field.id}
                  inputMode="numeric"
                  autoComplete="off"
                  aria-describedby={`${field.id}-hint`}
                  value={field.value}
                  onChange={(e) => field.onChange(digitsOnly(e.target.value))}
                  onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 bg-transparent text-[18px] font-semibold tabular-nums text-ink outline-none"
                />
                <span aria-hidden="true" className="text-[13px] text-ink-3">
                  {field.unit}
                </span>
              </span>
              <span id={`${field.id}-hint`} className="text-[12px] text-ink-3">
                {field.hint}
              </span>
            </div>
          ))}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="sim-xp" className="text-[13px] text-ink-3">
              {t("form.dailyExperience.label")}
            </label>
            <span className="flex h-[50px] cursor-text items-center rounded-2xl bg-paper-3 px-4 transition-colors hover:bg-paper-4 focus-within:bg-paper-4 focus-within:ring-2 focus-within:ring-brand">
              <input
                id="sim-xp"
                inputMode="numeric"
                autoComplete="off"
                aria-describedby="sim-xp-hint"
                value={
                  mode === "manual"
                    ? manualXpInput &&
                      formatNumber(Number(manualXpInput), locale)
                    : formatNumber(perDay, locale)
                }
                onChange={(e) => {
                  trackToolUsedOnce("xp_simulator");
                  setManualXpInput(digitsOnly(e.target.value));
                  setMode("manual");
                }}
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 bg-transparent text-[18px] font-semibold tabular-nums text-ink outline-none"
              />
              <span aria-hidden="true" className="text-[13px] text-ink-3">
                {t("units.xp")}
              </span>
            </span>
            <span id="sim-xp-hint" className="text-[12px] text-ink-3">
              {xpHint}
            </span>
          </div>

          {pace && (
            <div>
              <div id="sim-pace" className="mb-1.5 text-[13px] text-ink-3">
                {t("pace.label")}
              </div>
              <div
                role="group"
                aria-labelledby="sim-pace"
                className="relative flex gap-0.5 rounded-full bg-paper-3 p-1"
              >
                <ActiveIndicator className="bg-paper-2" />
                {paceOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={mode === option.value}
                    onClick={() => {
                      if (option.value === "manual" && mode !== "manual") {
                        setManualXpInput(String(perDay));
                      }
                      setMode(option.value);
                    }}
                    className={cn(
                      "press relative min-h-11 flex-1 rounded-full px-2 text-[13px] sm:min-h-[34px]",
                      mode === option.value
                        ? "font-medium text-ink"
                        : "text-ink-3 hover:text-ink",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <div className="flex min-w-0 flex-[1.5_1_520px] flex-col gap-4">
          <section
            aria-labelledby="sim-result"
            aria-live="polite"
            className="rounded-[32px] bg-paper-2 bg-[radial-gradient(80%_120%_at_100%_0%,rgba(232,180,60,0.18),rgba(232,180,60,0)_60%)] p-6 shadow-[var(--shadow)] sm:p-7 dark:bg-[radial-gradient(80%_120%_at_100%_0%,rgba(246,211,101,0.16),rgba(246,211,101,0)_60%)]"
          >
            <h2 id="sim-result" className="text-[13px] font-normal text-ink-3">
              {t("result.reachIn", { goal: goalLevel })}
            </h2>
            {days === null || tooFar ? (
              <p className="mt-2 text-[15px] text-ink-3">
                {t(days === null ? "result.noPace" : "result.tooSlow")}
              </p>
            ) : (
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-2">
                <span
                  className="font-display text-[72px] font-semibold leading-none tracking-[-0.025em] text-ink [font-variant-numeric:lining-nums] sm:text-[94px]"
                  style={FRAUNCES}
                >
                  <CountUp
                    value={days}
                    format={(v) => formatNumber(v, locale)}
                  />
                </span>
                <span
                  className="font-display text-[26px] font-semibold tracking-[-0.015em] text-ink sm:text-[32px]"
                  style={FRAUNCES}
                >
                  {t("result.daysUnit", { count: days })}
                </span>
                <span className="rounded-full bg-paper-3 px-3.5 py-1.5 text-[15px] text-ink sm:ml-2">
                  {t("result.around", { date: dateIn(days) })}
                </span>
              </div>
            )}

            <dl className="mt-[22px] grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className={tile}>
                <dt className="text-[12px] text-ink-3">
                  {t("result.remainingXp")}
                </dt>
                <dd className={tileValue} style={FRAUNCES}>
                  {formatCompact(remainingXp, locale)}
                </dd>
              </div>
              <div className={tile}>
                <dt className="text-[12px] text-ink-3">{t("result.levels")}</dt>
                <dd className={tileValue} style={FRAUNCES}>
                  +{formatNumber(Math.max(0, levelsToGo), locale)}
                </dd>
              </div>
              <div className={tile}>
                {comparison ? (
                  <>
                    <dt className="text-[12px] text-ink-3">
                      {comparison.label}
                    </dt>
                    <dd
                      className={cn(tileValue, "text-brand-text")}
                      style={FRAUNCES}
                    >
                      {comparisonDays === null
                        ? "—"
                        : t("result.days", { count: comparisonDays })}
                    </dd>
                  </>
                ) : (
                  <>
                    <dt className="text-[12px] text-ink-3">
                      {t("result.totalGoalXp")}
                    </dt>
                    <dd className={tileValue} style={FRAUNCES}>
                      {formatCompact(xpAt(goalLevel), locale)}
                    </dd>
                  </>
                )}
              </div>
            </dl>
          </section>

          {milestones.length > 0 && days !== null && !tooFar && (
            <section
              aria-labelledby="sim-milestones"
              data-reveal=""
              className="rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
            >
              <h2
                id="sim-milestones"
                className="text-[15px] font-semibold text-ink"
              >
                {t("result.milestonesTitle")}
              </h2>
              <ol className="relative mt-[18px] pl-7">
                <span
                  aria-hidden="true"
                  className="absolute bottom-2 left-[9px] top-2 w-0.5 rounded-full bg-paper-3"
                />
                {milestones.map((milestone) => (
                  <li
                    key={milestone.level}
                    className="relative flex flex-wrap items-center gap-x-3.5 gap-y-0.5 py-2.5"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -left-[26px] size-[18px] rounded-full shadow-[0_0_0_4px_var(--paper-2)]",
                        milestone.isGoal ? "bg-brand" : "bg-ink-4",
                      )}
                    />
                    <span className="w-16 text-[18px] font-semibold tabular-nums text-ink">
                      {milestone.level}
                    </span>
                    <span className="min-w-0 flex-1 text-[14px] text-ink-3">
                      {milestone.isGoal
                        ? t("result.goalMark", {
                            count: milestone.days ?? 0,
                          })
                        : t("result.inDays", { count: milestone.days ?? 0 })}
                    </span>
                    <span className="text-[14px] font-medium text-ink">
                      {dateIn(milestone.days ?? 0)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>

      <PartnershipCard
        placement="experience-simulator-results"
        className="mt-2"
      />
    </div>
  );
}
