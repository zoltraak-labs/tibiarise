"use client";

import { CircleNotch, Warning } from "@phosphor-icons/react";
import {
  buildSetups,
  CHARM_MECHANICS,
  type CharacterStats,
  type CharmSetup,
  parseHuntLog,
  type SetupStrategy,
} from "@tibiarise/shared/charms";
import {
  ProfileFrame,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  VocationAvatar,
} from "@tibiarise/ui";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getCreatureDetails } from "@/app/actions/charm-finder";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { TOOL_PAGE_CLASS, ToolHeader } from "@/components/tools/tool-header";
import { CHARMS } from "@/data/charms";
import { trackToolUsedOnce } from "@/lib/analytics";
import { normalizeCreature } from "@/lib/charm-finder/normalize";
import { setupsShareSameResult } from "@/lib/charm-finder/setups-match";
import { type AppLocale, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TibiaWikiCreature } from "@/models/tibia-data.model";
import { useGetUserCharacters } from "@/queries/user-data.query";
import { useCharmFinderStore } from "@/stores/charm-finder.store";

interface AnalyzedCreature {
  name: string;
  count: number;
  data?: TibiaWikiCreature;
}

/** Element colours from the canvas, keyed by the charm's element. */
const ELEMENT_COLORS: Record<string, string> = {
  Fire: "#FF7A45",
  Ice: "#6CC4FF",
  Energy: "#B47CFF",
  Earth: "#5FCB6E",
  Death: "#8E8A9C",
  Holy: "#F6D365",
  Physical: "#C9B8A6",
};

const EXAMPLE_LOG =
  "Killed Monsters:\n251x darklight striker\n120x darklight emissary\n95x darklight construct";

function charmColor(element?: string) {
  return (element && ELEMENT_COLORS[element]) || "var(--color-ink-4)";
}

function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="flex-none rounded-full"
      style={{ width: size, height: size, background: color }}
    />
  );
}

/** Numbered step heading used by the three input cards. */
function StepTitle({
  n,
  id,
  children,
}: {
  n: number;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <h2
      id={id}
      className="flex items-center gap-2.5 text-[15px] font-semibold text-ink"
    >
      <span
        aria-hidden="true"
        className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[12px] text-paper"
      >
        {n}
      </span>
      {children}
    </h2>
  );
}

const CARD = "rounded-[28px] bg-paper-2 p-[22px] shadow-[var(--shadow)]";
const FIELD =
  "h-11 w-full rounded-full border-0 bg-paper-3 px-4 text-[14px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand";
const SMALL_PILL =
  "press min-h-11 rounded-full bg-paper-3 px-3 text-[12px] text-ink hover:opacity-80 sm:min-h-8";

const BATCH_SIZE = 8;

export default function CharmFinderView() {
  const {
    selectedCharms,
    toggleCharm,
    setSelectedCharms,
    characterHealth,
    characterMana,
    characterLevel,
    slotBudget,
    setCharacterHealth,
    setCharacterMana,
    setCharacterLevel,
    setSlotBudget,
  } = useCharmFinderStore();
  const t = useTranslations();
  const { data: session } = useSession();
  const { data: myCharacters } = useGetUserCharacters(
    session?.user?.email ?? "",
  );
  const [accountIndex, setAccountIndex] = useState(0);
  const [analyzerText, setAnalyzerText] = useState("");
  const [creaturesData, setCreaturesData] = useState<AnalyzedCreature[]>([]);
  const [setups, setSetups] = useState<CharmSetup[]>([]);
  const [activeStrategy, setActiveStrategy] =
    useState<SetupStrategy>("slot-budget");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [failedCreatures, setFailedCreatures] = useState<string[]>([]);
  const [loadProgress, setLoadProgress] = useState<{
    loaded: number;
    total: number;
  } | null>(null);
  const [errorNonce, setErrorNonce] = useState(0);
  const [invalidField, setInvalidField] = useState<
    "log" | "charms" | "level" | null
  >(null);
  const resultsRef = useRef<HTMLElement>(null);
  const levelRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLTextAreaElement>(null);
  const firstCharmRef = useRef<HTMLButtonElement>(null);
  const charmListRef = useRef<HTMLDivElement>(null);

  // Level comes from the signed-in account, so the user does not retype it.
  const accountLevel =
    myCharacters?.[accountIndex % (myCharacters.length || 1)]?.level;
  useEffect(() => {
    if (accountLevel) setCharacterLevel(accountLevel);
  }, [accountLevel, setCharacterLevel]);

  const handleSelectAll = useCallback(() => {
    setSelectedCharms(CHARMS.map((c) => c.name));
  }, [setSelectedCharms]);

  const handleClearAll = useCallback(() => {
    setSelectedCharms([]);
  }, [setSelectedCharms]);

  const handleClear = useCallback(() => {
    setSetups([]);
    setCreaturesData([]);
    setFailedCreatures([]);
    setAnalyzerText("");
    setAnalysisError(null);
    setHasAnalyzed(false);
    setLoadProgress(null);
    setInvalidField(null);
  }, []);

  useEffect(() => {
    if (hasAnalyzed && !isAnalyzing && resultsRef.current) {
      if (window.innerWidth < 768)
        resultsRef.current.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
          block: "start",
        });
    }
  }, [hasAnalyzed, isAnalyzing]);

  const fetchCreatureData = async (
    name: string,
  ): Promise<TibiaWikiCreature | null> => {
    try {
      return await getCreatureDetails(name);
    } catch {
      return null;
    }
  };

  const revealField = (element: HTMLElement | null) => {
    if (!element) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    element.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "center",
    });
    element.focus();
  };

  const failValidation = (
    message: string,
    field: HTMLElement | null,
    which: "log" | "charms" | "level",
  ) => {
    toast.error(message);
    setAnalysisError(message);
    setInvalidField(which);
    setErrorNonce((n) => n + 1);
    revealField(field);
  };

  const loadCreatures = async (
    items: { name: string; count: number }[],
    onProgress?: (loaded: number, total: number) => void,
  ) => {
    const loaded: AnalyzedCreature[] = [];
    onProgress?.(0, items.length);
    for (let i = 0; i < items.length; i += BATCH_SIZE) {
      const batch = items.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((item) => fetchCreatureData(item.name)),
      );
      for (let j = 0; j < batch.length; j++) {
        const r = results[j];
        loaded.push({
          name: batch[j].name,
          count: batch[j].count,
          data: r.status === "fulfilled" ? r.value || undefined : undefined,
        });
      }
      onProgress?.(loaded.length, items.length);
    }
    return loaded;
  };

  const computeSetups = (loadedCreatures: AnalyzedCreature[]) => {
    const candidateCharms = selectedCharms
      .map((name) => CHARMS.find((c) => c.name === name))
      .filter(Boolean)
      .map((c) => CHARM_MECHANICS[c?.id ?? ""])
      .filter(Boolean);

    const normalizedCreatures = loadedCreatures
      .filter((c) => c.data !== undefined)
      .map((c) => normalizeCreature(c.data!, c.name, c.count));

    const stats: CharacterStats = {
      level: characterLevel,
      hp: characterHealth,
      mana: characterMana,
    };

    return buildSetups(candidateCharms, normalizedCreatures, stats, slotBudget);
  };

  const handleAnalyze = async () => {
    if (!analyzerText.trim()) {
      failValidation(
        t("CharmFinderPage.errors.pasteLog"),
        logRef.current,
        "log",
      );
      return;
    }
    if (selectedCharms.length === 0) {
      failValidation(
        t("CharmFinderPage.errors.selectCharm"),
        firstCharmRef.current ?? charmListRef.current,
        "charms",
      );
      return;
    }
    if (!characterLevel || characterLevel <= 0) {
      failValidation(
        t("CharmFinderPage.errors.levelRequired"),
        levelRef.current,
        "level",
      );
      return;
    }

    setIsAnalyzing(true);
    setHasAnalyzed(true);
    setAnalysisError(null);
    setInvalidField(null);
    setCreaturesData([]);
    setSetups([]);
    setFailedCreatures([]);
    setLoadProgress({ loaded: 0, total: 0 });

    try {
      const parsed = parseHuntLog(analyzerText)
        .sort((a, b) => b.count - a.count)
        .slice(0, 15);
      const loadedCreatures = await loadCreatures(parsed, (loaded, total) =>
        setLoadProgress({ loaded, total }),
      );
      setCreaturesData(loadedCreatures);
      setFailedCreatures(
        loadedCreatures.filter((c) => c.data === undefined).map((c) => c.name),
      );

      const resultSetups = computeSetups(loadedCreatures);

      setSetups(resultSetups);
      if (resultSetups.length > 0) {
        setActiveStrategy("slot-budget");
        trackToolUsedOnce("charm_finder");
      }
    } catch (error) {
      const msg = t("CharmFinderPage.errors.analyzeError");
      toast.error(msg);
      setAnalysisError(msg);
      console.error(error);
    } finally {
      setIsAnalyzing(false);
      setLoadProgress(null);
    }
  };

  const handleRetryFailed = async () => {
    if (failedCreatures.length === 0 || isRetrying) return;
    setIsRetrying(true);
    try {
      const retryItems = creaturesData.filter((c) =>
        failedCreatures.includes(c.name),
      );
      const retried = await loadCreatures(retryItems);
      const updated = creaturesData.map((c) => {
        const attempt = retried.find((r) => r.name === c.name);
        return attempt ? { ...c, data: attempt.data } : c;
      });
      setCreaturesData(updated);
      setFailedCreatures(
        updated.filter((c) => c.data === undefined).map((c) => c.name),
      );
      setSetups(computeSetups(updated));
    } catch (error) {
      console.error(error);
      toast.error(t("CharmFinderPage.errors.analyzeError"));
    } finally {
      setIsRetrying(false);
    }
  };

  const unlockedCount = selectedCharms.length;
  const currentSetup = setups.find((s) => s.strategy === activeStrategy);
  const hasAssignments = (currentSetup?.assignments.length ?? 0) > 0;
  const matchedCount = creaturesData.filter((c) => c.data !== undefined).length;
  const noResultsDescription =
    creaturesData.length === 0
      ? t("CharmFinderPage.results.noResults.noCreatures")
      : matchedCount === 0
        ? t("CharmFinderPage.results.noResults.noMatches", {
            n: creaturesData.length,
          })
        : t("CharmFinderPage.results.noResults.noElemental");

  const locale = useLocale() as AppLocale;
  const strategyTitle = (strategy: SetupStrategy) =>
    t(`CharmFinderPage.strategies.${strategy}.title`);
  const charmOf = (id: string) => CHARMS.find((c) => c.id === id);
  const usedCharmIds = new Set(
    (currentSetup?.assignments ?? []).map((a) => a.charmId),
  );
  const totalSlots = slotBudget === "unlimited" ? null : slotBudget;
  const totalKills = creaturesData.reduce((sum, c) => sum + c.count, 0);
  // The creature whose assigned charm yields the most expected damage.
  const bestCreature = (currentSetup?.assignments ?? []).reduce<{
    name: string;
    value: number;
  } | null>((best, a) => {
    const kills = creaturesData.find((c) => c.name === a.creatureName)?.count;
    const value = a.perProcDamage * a.procChance * (kills ?? 0);
    return !best || value > best.value ? { name: a.creatureName, value } : best;
  }, null);

  const elementLabel = (element?: string) =>
    element ? t(`CharmFinderPage.elements.${element}`) : "—";

  const copyConfiguration = () => {
    if (!currentSetup) return;
    const text = creaturesData
      .map((item) => {
        const a = currentSetup.assignments.find(
          (x) => x.creatureName === item.name,
        );
        return `${item.name}: ${a ? (charmOf(a.charmId)?.name ?? "—") : t("CharmFinderPage.results.noCharmChip")}`;
      })
      .join("\n");
    navigator.clipboard.writeText(text).catch(() => {});
    toast(t("CharmFinderPage.results.configCopied"));
  };

  const accountCharacter =
    myCharacters?.[accountIndex % (myCharacters.length || 1)];
  const slotLabel =
    slotBudget === "unlimited"
      ? t("CharmFinderPage.budgetOptions.unlimited")
      : slotBudget === 2
        ? t("CharmFinderPage.budgetOptions.free")
        : t("CharmFinderPage.budgetOptions.premium");
  const formatPercent = (value: number) =>
    new Intl.NumberFormat(locale, {
      style: "percent",
      maximumFractionDigits: 0,
    }).format(value);
  const analyzingLabel =
    loadProgress && loadProgress.total > 0
      ? t("CharmFinderPage.results.analyzingProgress", {
          loaded: loadProgress.loaded,
          total: loadProgress.total,
        })
      : t("CharmFinderPage.results.analyzing");
  const strategiesMatch = setupsShareSameResult(setups);

  return (
    <div className={TOOL_PAGE_CLASS}>
      <ToolHeader
        backLabel={t("ToolsPage.heading")}
        title={t("CharmFinderPage.heading")}
        description={t("CharmFinderPage.subtitle")}
      />

      <div className="flex flex-wrap items-start gap-4">
        {/* LEFT column: the three steps */}
        <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-4">
          <section aria-labelledby="cf-step-1" className={CARD}>
            <StepTitle n={1} id="cf-step-1">
              {t("CharmFinderPage.step0.title")}
            </StepTitle>

            {accountCharacter && (
              <div className="mt-3.5 flex items-center gap-3 rounded-[18px] bg-paper-3 px-3 py-2.5">
                <ProfileFrame tier="none" size={40}>
                  <VocationAvatar
                    vocation={accountCharacter.vocation}
                    name={accountCharacter.name}
                    photoUrl={accountCharacter.photoUrl}
                    size="fill"
                  />
                </ProfileFrame>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-ink">
                    {t("CharmFinderPage.step0.character", {
                      name: accountCharacter.name,
                      level: accountCharacter.level,
                    })}
                  </span>
                  <span className="block text-[12px] text-ink-3">
                    {t("CharmFinderPage.step0.fromAccount", {
                      slots: slotLabel,
                    })}
                  </span>
                </span>
                {(myCharacters?.length ?? 0) > 1 && (
                  <button
                    type="button"
                    onClick={() => setAccountIndex((i) => i + 1)}
                    className={cn(SMALL_PILL, "bg-paper-2")}
                  >
                    {t("CharmFinderPage.step0.swap")}
                  </button>
                )}
              </div>
            )}

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] text-ink-3">
                  {t("CharmFinderPage.characterLevel")}
                </span>
                <input
                  ref={levelRef}
                  id="cf-character-level"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder={t("CharmFinderPage.form.level.placeholder")}
                  value={characterLevel || ""}
                  onChange={(e) => {
                    setCharacterLevel(parseInt(e.target.value, 10) || 0);
                    if (invalidField === "level") {
                      setInvalidField(null);
                      setAnalysisError(null);
                    }
                  }}
                  aria-invalid={invalidField === "level" || undefined}
                  aria-describedby={
                    invalidField === "level" ? "cf-analysis-error" : undefined
                  }
                  className={FIELD}
                />
              </label>
              <div className="flex flex-col gap-1.5">
                <span id="slot-budget-label" className="text-[13px] text-ink-3">
                  {t("CharmFinderPage.slotBudget")}
                </span>
                <Select
                  value={String(slotBudget)}
                  onValueChange={(value) =>
                    setSlotBudget(
                      value === "unlimited"
                        ? "unlimited"
                        : (parseInt(value, 10) as 2 | 6),
                    )
                  }
                >
                  <SelectTrigger aria-labelledby="slot-budget-label">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">
                      {t("CharmFinderPage.budgetOptions.free")}
                    </SelectItem>
                    <SelectItem value="6">
                      {t("CharmFinderPage.budgetOptions.premium")}
                    </SelectItem>
                    <SelectItem value="unlimited">
                      {t("CharmFinderPage.budgetOptions.unlimited")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {selectedCharms.includes("Overpower") && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] text-ink-3">
                    {t("CharmFinderPage.characterHP")}
                  </span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder={t("CharmFinderPage.form.hp.placeholder")}
                    value={characterHealth || ""}
                    onChange={(e) =>
                      setCharacterHealth(parseInt(e.target.value, 10) || 0)
                    }
                    className={FIELD}
                  />
                </label>
              )}
              {selectedCharms.includes("Overflux") && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] text-ink-3">
                    {t("CharmFinderPage.characterMana")}
                  </span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder={t("CharmFinderPage.form.mana.placeholder")}
                    value={characterMana || ""}
                    onChange={(e) =>
                      setCharacterMana(parseInt(e.target.value, 10) || 0)
                    }
                    className={FIELD}
                  />
                </label>
              )}
            </div>
          </section>

          <section aria-labelledby="cf-step-2" className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StepTitle n={2} id="cf-step-2">
                {t("CharmFinderPage.step1.title")}
              </StepTitle>
              <span className="text-[12px] text-ink-3">
                {t("CharmFinderPage.charmsCount", {
                  n: unlockedCount,
                  total: CHARMS.length,
                })}
              </span>
            </div>
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={handleSelectAll}
                className={SMALL_PILL}
              >
                {t("CharmFinderPage.selectAll")}
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className={SMALL_PILL}
              >
                {t("CharmFinderPage.clearAll")}
              </button>
            </div>

            <TooltipProvider>
              <div ref={charmListRef} className="mt-3.5 flex flex-wrap gap-1.5">
                {CHARMS.map((charm, index) => {
                  const isSelected = selectedCharms.includes(charm.name);
                  return (
                    <Tooltip key={charm.name}>
                      <TooltipTrigger asChild>
                        <button
                          ref={index === 0 ? firstCharmRef : undefined}
                          type="button"
                          aria-pressed={isSelected}
                          aria-invalid={
                            index === 0 && invalidField === "charms"
                              ? true
                              : undefined
                          }
                          aria-describedby={
                            index === 0 && invalidField === "charms"
                              ? "cf-analysis-error"
                              : undefined
                          }
                          onClick={() => {
                            toggleCharm(charm.name);
                            if (invalidField === "charms") {
                              setInvalidField(null);
                              setAnalysisError(null);
                            }
                          }}
                          className={cn(
                            "press inline-flex min-h-11 items-center gap-2 rounded-full pl-2 pr-3 text-[13px] sm:min-h-[34px]",
                            isSelected
                              ? "bg-paper-3 text-ink"
                              : "text-ink-3 ring-1 ring-inset ring-border",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className="h-[18px] w-[18px] flex-none rounded-full"
                            style={{
                              background: charmColor(charm.element),
                              opacity: isSelected ? 1 : 0.45,
                            }}
                          />
                          {charm.name}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs text-xs">
                        {t(charm.description)}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </TooltipProvider>
          </section>

          {(selectedCharms.includes("Low Blow") ||
            selectedCharms.includes("Savage Blow")) && (
            <aside className="rounded-[22px] bg-paper-3 p-4">
              <div className="text-[13px] font-semibold text-ink">
                {t("CharmFinderPage.results.critInfoTitle")}
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-3">
                {t("CharmFinderPage.results.critInfoNote")}
              </p>
            </aside>
          )}

          <section aria-labelledby="cf-step-3" className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StepTitle n={3} id="cf-step-3">
                {t("CharmFinderPage.step2.title")}
              </StepTitle>
              <button
                type="button"
                onClick={() => {
                  setAnalyzerText(EXAMPLE_LOG);
                  setAnalysisError(null);
                }}
                className={SMALL_PILL}
              >
                {t("CharmFinderPage.useExample")}
              </button>
            </div>
            <textarea
              ref={logRef}
              id="cf-hunt-log"
              aria-label={t("CharmFinderPage.step2.title")}
              aria-invalid={invalidField === "log" || undefined}
              aria-describedby={
                invalidField === "log"
                  ? "cf-log-hint cf-analysis-error"
                  : "cf-log-hint"
              }
              rows={7}
              placeholder={t("CharmFinderPage.form.log.placeholder")}
              className="mt-3.5 w-full resize-y rounded-[18px] border-0 bg-paper-3 px-4 py-3.5 font-mono text-base leading-[1.6] text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-brand sm:text-[12px]"
              value={analyzerText}
              onChange={(e) => {
                setAnalyzerText(e.target.value);
                if (invalidField === "log") {
                  setInvalidField(null);
                  setAnalysisError(null);
                }
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  handleAnalyze();
                }
              }}
            />
            <p id="cf-log-hint" className="mt-2 text-[12px] text-ink-3">
              {t("CharmFinderPage.step2.hint")}
            </p>

            {analysisError && (
              <div
                key={errorNonce}
                id="cf-analysis-error"
                role="alert"
                className="mt-2.5 flex items-center gap-2 rounded-[14px] bg-paper-3 px-3 py-2 text-[12px] text-danger"
              >
                <Warning className="h-3.5 w-3.5 flex-shrink-0" />
                {analysisError}
              </div>
            )}

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              aria-busy={isAnalyzing}
              className="press mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-semibold text-[#0d0e10] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isAnalyzing ? (
                <>
                  <CircleNotch className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                  {loadProgress && loadProgress.total > 0
                    ? analyzingLabel
                    : t("CharmFinderPage.analyzeButton.loading")}
                </>
              ) : (
                t("CharmFinderPage.analyzeButton.idle")
              )}
            </button>
          </section>
        </div>

        {/* RIGHT column: results */}
        <section
          ref={resultsRef}
          aria-labelledby="cf-results"
          className="min-w-0 flex-[1.3_1_520px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="cf-results"
                className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {t("CharmFinderPage.emptyState.title")}
              </h2>
              {hasAssignments && currentSetup ? (
                <p className="mt-0.5 text-[13px] text-ink-3">
                  {t("CharmFinderPage.results.summary", {
                    creatures: creaturesData.length,
                    assigned: creaturesData.filter((c) =>
                      currentSetup.assignments.some(
                        (a) => a.creatureName === c.name,
                      ),
                    ).length,
                    kills: formatNumber(totalKills, locale),
                  })}
                </p>
              ) : (
                <p className="mt-0.5 text-[13px] text-ink-3">
                  {t("CharmFinderPage.emptyState.description")}
                </p>
              )}
            </div>
            {setups.length > 0 && hasAssignments && !isAnalyzing && (
              <div
                role="group"
                aria-label={t("CharmFinderPage.criteria")}
                className="flex flex-wrap gap-0.5 rounded-full bg-paper-3 p-1"
              >
                {setups.map((setup) => {
                  const isActive = activeStrategy === setup.strategy;
                  return (
                    <button
                      key={setup.strategy}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveStrategy(setup.strategy)}
                      className={cn(
                        "press min-h-11 rounded-full px-3 text-[12px] sm:min-h-[30px]",
                        isActive
                          ? "bg-paper-2 font-medium text-ink"
                          : "text-ink-3",
                      )}
                    >
                      {strategyTitle(setup.strategy)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {isAnalyzing && (
            <div
              role="status"
              aria-label={analyzingLabel}
              className="flex flex-col items-center justify-center gap-3 py-16"
            >
              <CircleNotch className="h-8 w-8 animate-spin text-brand-text motion-reduce:animate-none" />
              <span aria-hidden="true" className="text-[13px] text-ink-3">
                {analyzingLabel}
              </span>
            </div>
          )}

          {/* Empty state: always teaches the next step */}
          {!isAnalyzing && !hasAnalyzed && (
            <div className="mt-5 rounded-[22px] bg-paper-3 p-5">
              <div className="text-[14px] font-semibold text-ink">
                {t("CharmFinderPage.emptyState.noAnalysis")}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-3">
                {t("CharmFinderPage.emptyState.instruction")}
              </p>
              <ul className="mt-3 flex flex-col gap-1.5">
                {[
                  t("CharmFinderPage.tips.tip1"),
                  t("CharmFinderPage.tips.tip2"),
                  t("CharmFinderPage.tips.tip3"),
                ].map((tip) => (
                  <li key={tip} className="flex gap-2 text-[12px] text-ink-3">
                    <span aria-hidden="true" className="text-brand-text">
                      →
                    </span>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!isAnalyzing && hasAnalyzed && analysisError && !hasAssignments && (
            <div className="mt-5 flex flex-col items-start gap-3 rounded-[22px] bg-paper-3 p-5">
              <p role="alert" className="text-[13px] text-danger">
                {analysisError}
              </p>
              <button
                type="button"
                onClick={handleAnalyze}
                className={cn(SMALL_PILL, "bg-paper-2 px-4")}
              >
                {t("CharmFinderPage.results.noResults.retry")}
              </button>
            </div>
          )}

          {/* A finished analysis without a result is explained, not an error */}
          {!isAnalyzing && hasAnalyzed && !analysisError && !hasAssignments && (
            <div className="mt-5 flex flex-col items-start gap-3 rounded-[22px] bg-paper-3 p-5">
              <div role="status">
                <div className="text-[14px] font-semibold text-ink">
                  {t("CharmFinderPage.results.noResults.title")}
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-3">
                  {noResultsDescription}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleAnalyze}
                  className={cn(SMALL_PILL, "bg-paper-2 px-4")}
                >
                  {t("CharmFinderPage.results.noResults.retry")}
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className={cn(SMALL_PILL, "bg-paper-2 px-4")}
                >
                  {t("CharmFinderPage.results.clear")}
                </button>
              </div>
            </div>
          )}

          {!isAnalyzing && currentSetup && hasAssignments && (
            <div>
              <p className="sr-only" role="status">
                {t("CharmFinderPage.results.resultsSummary", {
                  creatures: creaturesData.length,
                  assigned: currentSetup.assignments.length,
                })}
              </p>

              {failedCreatures.length > 0 && (
                <div
                  role="status"
                  className="mt-4 flex flex-wrap items-center gap-2.5 rounded-[18px] bg-paper-3 px-4 py-3"
                >
                  <span className="min-w-[160px] flex-1 text-[12px] text-ink-2">
                    {t("CharmFinderPage.results.partialWarning", {
                      total: creaturesData.length,
                      matched: matchedCount,
                      failed: failedCreatures.length,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={handleRetryFailed}
                    disabled={isRetrying}
                    className={cn(
                      SMALL_PILL,
                      "flex items-center gap-1.5 bg-paper-2 disabled:opacity-50",
                    )}
                  >
                    {isRetrying && (
                      <CircleNotch className="h-3 w-3 animate-spin motion-reduce:animate-none" />
                    )}
                    {t("CharmFinderPage.results.retryFailed")}
                  </button>
                </div>
              )}

              {/* Slots, drawn: used and free */}
              <ul
                aria-label={t("CharmFinderPage.results.slotsUsed")}
                className="mt-[18px] flex gap-2"
              >
                {Array.from({
                  length: Math.max(totalSlots ?? usedCharmIds.size, 1),
                }).map((_, index) => {
                  const id = [...usedCharmIds][index];
                  const charm = id ? charmOf(id) : undefined;
                  return (
                    <li
                      key={index}
                      className={cn(
                        "flex h-14 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed px-1 text-[12px] font-semibold",
                        charm
                          ? "border-transparent bg-paper-3 text-ink"
                          : "border-ink-4 text-ink-3",
                      )}
                    >
                      {charm && <Dot color={charmColor(charm.element)} />}
                      <span className="truncate">
                        {charm?.name ?? t("CharmFinderPage.results.free")}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-[12px] text-ink-3">
                {totalSlots === null
                  ? t("CharmFinderPage.results.slotsUnlimited", {
                      used: usedCharmIds.size,
                    })
                  : t("CharmFinderPage.results.slotsLine", {
                      used: usedCharmIds.size,
                      total: totalSlots,
                      free: Math.max(totalSlots - usedCharmIds.size, 0),
                    })}
              </p>
              <p className="mt-1 text-[12px] text-ink-3">
                {t(`CharmFinderPage.strategies.${activeStrategy}.description`)}
              </p>
              {strategiesMatch && (
                <p role="status" className="mt-2 text-[12px] text-ink-2">
                  {t("CharmFinderPage.results.sameStrategies")}
                </p>
              )}

              {/* One card per creature */}
              <ul className="mt-[18px] flex flex-col gap-2.5">
                {creaturesData.map((item) => {
                  const assignment = currentSetup.assignments.find(
                    (a) => a.creatureName === item.name,
                  );
                  const charm = assignment
                    ? charmOf(assignment.charmId)
                    : undefined;
                  const mod = assignment
                    ? Math.round((assignment.elementMod - 1) * 100)
                    : 0;
                  return (
                    <li
                      key={item.name}
                      data-reveal=""
                      className="rounded-[22px] bg-paper-3 px-[18px] py-4"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="flex h-11 w-11 flex-none items-center justify-center overflow-hidden rounded-[14px] bg-paper-2 font-semibold text-ink-3">
                          {item.data?.image_url ? (
                            <Image
                              src={item.data.image_url}
                              alt=""
                              width={32}
                              height={32}
                              className="object-contain"
                              unoptimized
                            />
                          ) : (
                            item.name.charAt(0).toUpperCase()
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold capitalize text-ink">
                            {item.name}
                          </span>
                          <span className="block text-[12px] text-ink-3">
                            {t("CharmFinderPage.results.killsCount", {
                              n: formatNumber(item.count, locale),
                            })}
                            {assignment && bestCreature?.name === item.name
                              ? ` · ${t("CharmFinderPage.results.bestEarner")}`
                              : ""}
                            {!assignment && item.data
                              ? ` · ${t("CharmFinderPage.results.noCharmReason")}`
                              : ""}
                            {!item.data
                              ? ` · ${t("CharmFinderPage.results.unmatched")}`
                              : ""}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "inline-flex h-[34px] flex-none items-center gap-2 rounded-full pl-2.5 pr-3.5 text-[13px] font-semibold",
                            charm ? "bg-paper-2 text-ink" : "text-ink-3",
                          )}
                        >
                          <Dot
                            color={
                              charm
                                ? charmColor(charm.element)
                                : "var(--color-ink-4)"
                            }
                            size={14}
                          />
                          {charm?.name ??
                            t("CharmFinderPage.results.noCharmChip")}
                        </span>
                      </div>
                      {assignment && (
                        <dl className="mt-3 grid grid-cols-3 gap-2">
                          <div className="rounded-[14px] bg-paper-2 px-3 py-2.5">
                            <dt className="text-[11px] text-ink-3">
                              {t("CharmFinderPage.results.weaknessLabel")}
                            </dt>
                            <dd className="text-[14px] font-semibold text-ink">
                              {mod === 0
                                ? t("CharmFinderPage.results.neutral")
                                : `${elementLabel(assignment.element)} ${mod > 0 ? "+" : "−"}${Math.abs(mod)}%`}
                            </dd>
                          </div>
                          <div className="rounded-[14px] bg-paper-2 px-3 py-2.5">
                            <dt className="text-[11px] text-ink-3">
                              {t("CharmFinderPage.results.dmgProcLabel")}
                            </dt>
                            <dd className="text-[14px] font-semibold text-ink">
                              {t("CharmFinderPage.results.dmgValue", {
                                n: formatNumber(
                                  Math.round(
                                    Math.max(0, assignment.perProcDamage),
                                  ),
                                  locale,
                                ),
                              })}
                            </dd>
                          </div>
                          <div className="rounded-[14px] bg-paper-2 px-3 py-2.5">
                            <dt className="text-[11px] text-ink-3">
                              {t("CharmFinderPage.results.procChanceLabel")}
                            </dt>
                            <dd className="text-[14px] font-semibold text-ink">
                              {formatPercent(assignment.procChance)}
                            </dd>
                          </div>
                        </dl>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copyConfiguration}
                  className="press h-11 rounded-full bg-paper-3 px-[18px] text-[14px] text-ink hover:opacity-80"
                >
                  {t("CharmFinderPage.results.copyConfig")}
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="press h-11 rounded-full px-[18px] text-[14px] text-ink-3 hover:text-ink"
                >
                  {t("CharmFinderPage.results.clear")}
                </button>
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-3">
                {t("CharmFinderPage.results.footerNote")}
              </p>
            </div>
          )}
        </section>
      </div>
      <PartnershipCard placement="charm-finder-results" className="mt-2" />
    </div>
  );
}
