"use client";

import {
  CircleNotch,
  Diamond,
  Flame,
  Star,
  Warning,
} from "@phosphor-icons/react";
import {
  buildSetups,
  CHARM_MECHANICS,
  type CharacterStats,
  type CharmSetup,
  parseHuntLog,
  type SetupStrategy,
} from "@tibiarise/shared/charms";
import {
  Button,
  Card,
  Input,
  Label,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@tibiarise/ui";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getCreatureDetails } from "@/app/actions/charm-finder";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { CHARMS } from "@/data/charms";
import { Link } from "@/i18n/routing";
import { normalizeCreature } from "@/lib/charm-finder/normalize";
import { cn } from "@/lib/utils";
import type { TibiaWikiCreature } from "@/models/tibia-data.model";
import { useCharmFinderStore } from "@/stores/charm-finder.store";

interface AnalyzedCreature {
  name: string;
  count: number;
  data?: TibiaWikiCreature;
}

function CharmDot({ color }: { color: string }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" style={{ flexShrink: 0 }}>
      <rect
        x="5"
        y="0.5"
        width="6.5"
        height="6.5"
        rx="1.5"
        transform="rotate(45 5 5)"
        fill={color}
        opacity="0.85"
      />
    </svg>
  );
}

const CHARM_COLORS: Record<string, string> = {
  Carnage: "#A05040",
  Curse: "#7A6090",
  "Divine Wrath": "#C4A040",
  Dodge: "#4A6741",
  Enflame: "#B05A30",
  Freeze: "#4A80A0",
  "Low Blow": "#A05040",
  Overpower: "#7A6090",
  Overflux: "#4A6741",
  Parry: "#6080A0",
  Poison: "#5A7A40",
  "Savage Blow": "#A05040",
  Wound: "#904040",
  Zap: "#8090C0",
};

const BATCH_SIZE = 4;

export default function CharmFinderView() {
  const {
    selectedCharms,
    toggleCharm,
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
  const [analyzerText, setAnalyzerText] = useState("");
  const [creaturesData, setCreaturesData] = useState<AnalyzedCreature[]>([]);
  const [setups, setSetups] = useState<CharmSetup[]>([]);
  const [activeStrategy, setActiveStrategy] =
    useState<SetupStrategy>("slot-budget");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [failedCreatures, setFailedCreatures] = useState<string[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);

  const handleSelectAll = useCallback(() => {
    CHARMS.forEach((charm) => {
      if (!selectedCharms.includes(charm.name)) toggleCharm(charm.name);
    });
  }, [selectedCharms, toggleCharm]);

  const handleClearAll = useCallback(() => {
    CHARMS.forEach((charm) => {
      if (selectedCharms.includes(charm.name)) toggleCharm(charm.name);
    });
  }, [selectedCharms, toggleCharm]);

  useEffect(() => {
    if (setups.length > 0 && resultsRef.current) {
      if (window.innerWidth < 768)
        resultsRef.current.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
    }
  }, [setups]);

  const fetchCreatureData = async (
    name: string,
  ): Promise<TibiaWikiCreature | null> => {
    try {
      return await getCreatureDetails(name);
    } catch {
      return null;
    }
  };

  const loadCreatures = async (items: { name: string; count: number }[]) => {
    const loaded: AnalyzedCreature[] = [];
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
      toast.error(t("CharmFinderPage.errors.pasteLog"));
      return;
    }
    if (selectedCharms.length === 0) {
      toast.error(t("CharmFinderPage.errors.selectCharm"));
      return;
    }
    if (!characterLevel || characterLevel <= 0) {
      toast.error(t("CharmFinderPage.errors.levelRequired"));
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setCreaturesData([]);
    setSetups([]);
    setFailedCreatures([]);

    try {
      const parsed = parseHuntLog(analyzerText)
        .sort((a, b) => b.count - a.count)
        .slice(0, 15);
      const loadedCreatures = await loadCreatures(parsed);
      setCreaturesData(loadedCreatures);
      setFailedCreatures(
        loadedCreatures.filter((c) => c.data === undefined).map((c) => c.name),
      );

      const resultSetups = computeSetups(loadedCreatures);

      setSetups(resultSetups);
      if (resultSetups.length > 0) {
        setActiveStrategy("slot-budget");
      }
    } catch (error) {
      const msg = t("CharmFinderPage.errors.analyzeError");
      toast.error(msg);
      setAnalysisError(msg);
      console.error(error);
    } finally {
      setIsAnalyzing(false);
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

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh mx-auto">
      {/* Breadcrumb */}
      <div className="font-mono text-[11px] text-ink-3 flex items-center gap-1.5 mb-3">
        <Link href="/" className="text-sage hover:underline">
          Home
        </Link>
        <span>›</span>
        <Link href="/tools" className="text-sage hover:underline">
          Arsenal TibiaRise
        </Link>
        <span>›</span>
        <span>{t("CharmFinderPage.title")}</span>
      </div>

      {/* Page header */}
      <div className="pb-6 mb-6 border-b border-border">
        <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1">
          {t("CharmFinderPage.title")}
        </h1>
        <p className="font-mono text-[12px] text-ink-3">
          {t("CharmFinderPage.subtitle")}
        </p>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[14px] items-start">
        {/* LEFT column */}
        <div className="flex flex-col gap-[14px]">
          {/* Card 1: Setup and Unlocked Charms */}
          <Card radius="md" padding="md">
            {/* Level & Budget Configuration Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4 pb-4 border-b border-border">
              <div className="space-y-1.5">
                <Label
                  htmlFor="charm-character-level"
                  className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3"
                >
                  {t("CharmFinderPage.characterLevel")}
                </Label>
                <Input
                  id="charm-character-level"
                  type="number"
                  placeholder={t("CharmFinderPage.form.level.placeholder")}
                  value={characterLevel || ""}
                  onChange={(e) =>
                    setCharacterLevel(parseInt(e.target.value, 10) || 0)
                  }
                  className="h-11 sm:h-9 text-base sm:text-[13px] px-3 bg-paper border-border rounded-md"
                  min="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="charm-slot-budget"
                  className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3"
                >
                  {t("CharmFinderPage.slotBudget")}
                </Label>
                <select
                  id="charm-slot-budget"
                  value={slotBudget}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSlotBudget(
                      val === "unlimited"
                        ? "unlimited"
                        : (parseInt(val, 10) as 2 | 6),
                    );
                  }}
                  className="w-full h-11 sm:h-9 px-3 text-base sm:text-[13px] bg-paper border border-border rounded-md outline-none focus:border-sage focus:ring-3 focus:ring-sage-light transition-all duration-200 text-ink cursor-pointer"
                >
                  <option value={2}>
                    {t("CharmFinderPage.budgetOptions.free")}
                  </option>
                  <option value={6}>
                    {t("CharmFinderPage.budgetOptions.premium")}
                  </option>
                  <option value="unlimited">
                    {t("CharmFinderPage.budgetOptions.unlimited")}
                  </option>
                </select>
              </div>
            </div>

            <div className="flex items-start justify-between mb-1">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-[var(--radius-sm)] bg-sage-light border border-sage-mid/30 flex items-center justify-center text-sage flex-shrink-0">
                  <Star className="w-3.5 h-3.5" weight="duotone" />
                </div>
                <div className="text-[14px] font-medium text-ink">
                  {t("CharmFinderPage.step1.title")}
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="min-h-11 sm:min-h-0 font-mono text-[10px] text-sage bg-sage-light border border-sage-mid/40 rounded-full px-3 py-1 cursor-pointer hover:brightness-95 transition-[filter]"
                >
                  {t("CharmFinderPage.selectAll")}
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="min-h-11 sm:min-h-0 font-mono text-[10px] text-ink-3 bg-paper border border-border rounded-full px-3 py-1 cursor-pointer hover:brightness-95 transition-[filter]"
                >
                  {t("CharmFinderPage.clearAll")}
                </button>
              </div>
            </div>

            <p className="text-[12px] text-ink-3 mb-3.5 ml-[38px]">
              {t("CharmFinderPage.step1.description")}
              {unlockedCount > 0 && (
                <span className="text-sage font-medium">
                  {" "}
                  {t("CharmFinderPage.results.selectedCount", {
                    n: unlockedCount,
                  })}
                  .
                </span>
              )}
            </p>

            <TooltipProvider>
              <div className="grid grid-cols-2 gap-1.5">
                {CHARMS.map((charm) => {
                  const isSelected = selectedCharms.includes(charm.name);
                  const dotColor = CHARM_COLORS[charm.name] || "#4A6741";
                  return (
                    <Tooltip key={charm.name}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleCharm(charm.name)}
                          className={cn(
                            "flex min-h-11 items-center gap-2 px-3 py-2 rounded-md cursor-pointer select-none text-left transition-colors border",
                            isSelected
                              ? "bg-sage-light border-sage-mid/50"
                              : "bg-paper border-border",
                          )}
                        >
                          {/* Checkbox */}
                          <div
                            aria-hidden="true"
                            className={cn(
                              "flex-shrink-0 w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center transition-colors",
                              isSelected
                                ? "border-sage bg-sage"
                                : "border-border bg-transparent",
                            )}
                          >
                            {isSelected && (
                              <svg
                                width="8"
                                height="8"
                                viewBox="0 0 8 8"
                                fill="none"
                              >
                                <path
                                  d="M1.5 4L3.2 5.7L6.5 2.3"
                                  stroke="white"
                                  strokeWidth="1.4"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            )}
                          </div>
                          <CharmDot color={dotColor} />
                          <span
                            className={cn(
                              "text-[12px] truncate font-sans",
                              isSelected
                                ? "font-medium text-sage-dark"
                                : "font-normal text-ink-2",
                            )}
                          >
                            {charm.name}
                          </span>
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

            {/* HP/Mana inputs for Overpower/Overflux */}
            {(selectedCharms.includes("Overpower") ||
              selectedCharms.includes("Overflux")) && (
              <div className="flex gap-3 mt-4 pt-4 border-t border-border">
                {selectedCharms.includes("Overpower") && (
                  <div className="flex-1 space-y-1.5">
                    <Label
                      htmlFor="charm-character-health"
                      className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3"
                    >
                      {t("CharmFinderPage.characterHP")}
                    </Label>
                    <Input
                      id="charm-character-health"
                      type="number"
                      placeholder={t("CharmFinderPage.form.hp.placeholder")}
                      value={characterHealth || ""}
                      onChange={(e) =>
                        setCharacterHealth(parseInt(e.target.value, 10) || 0)
                      }
                      className="h-11 sm:h-9 text-base sm:text-[13px] px-3 bg-paper border-border rounded-md"
                      min="0"
                    />
                  </div>
                )}
                {selectedCharms.includes("Overflux") && (
                  <div className="flex-1 space-y-1.5">
                    <Label
                      htmlFor="charm-character-mana"
                      className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3"
                    >
                      {t("CharmFinderPage.characterMana")}
                    </Label>
                    <Input
                      id="charm-character-mana"
                      type="number"
                      placeholder={t("CharmFinderPage.form.mana.placeholder")}
                      value={characterMana || ""}
                      onChange={(e) =>
                        setCharacterMana(parseInt(e.target.value, 10) || 0)
                      }
                      className="h-11 sm:h-9 text-base sm:text-[13px] px-3 bg-paper border-border rounded-md"
                      min="0"
                    />
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Low Blow / Savage Blow Info Card */}
          {(selectedCharms.includes("Low Blow") ||
            selectedCharms.includes("Savage Blow")) && (
            <Card
              radius="md"
              padding="sm"
              className="bg-paper-3/50 border border-border"
            >
              <div className="flex items-start gap-2.5">
                <Diamond className="w-5 h-5 text-sage mt-0.5" weight="fill" />
                <div className="space-y-1">
                  <div className="text-[12px] font-semibold text-ink">
                    Critical Charms Info
                  </div>
                  <p className="text-[11px] text-ink-3 leading-relaxed">
                    {t("CharmFinderPage.results.critInfoNote")}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* Card 2: Hunt Log */}
          <Card radius="md" padding="md">
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-7 h-7 rounded-[var(--radius-sm)] bg-paper border border-border flex items-center justify-center text-ink-3 flex-shrink-0">
                <svg
                  width="13"
                  height="13"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
              <div className="text-[14px] font-medium text-ink">
                {t("CharmFinderPage.step2.title")}
              </div>
            </div>
            <p className="text-[12px] text-ink-3 mb-3 ml-[38px]">
              {t("CharmFinderPage.step2.description")}
            </p>

            <Textarea
              aria-label={t("CharmFinderPage.step2.title")}
              placeholder={`Paste your Hunt Analyzer session data here.\n\nExample:\nSession data: From 2023-09-13, 10:35:02 to 2023-09-13, 11:40:55\nKilled Monsters:\n251x darklight striker\n120x darklight emissary\n95x darklight construct...`}
              className="min-h-[160px] font-mono text-base sm:text-[11.5px] bg-paper border border-border rounded-md resize-y focus-visible:ring-sage/30 focus-visible:border-sage/50 text-ink"
              value={analyzerText}
              onChange={(e) => setAnalyzerText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  handleAnalyze();
                }
              }}
            />

            {analysisError && (
              <div className="font-mono text-[11px] text-terra bg-terra-light border border-terra-light rounded-[var(--radius-sm)] px-3 py-2 mt-2.5 flex items-center gap-2">
                <Warning className="w-3.5 h-3.5 flex-shrink-0" />
                {analysisError}
              </div>
            )}

            <div className="flex items-center justify-between mt-3.5">
              <span className="font-mono text-[10px] text-ink-3">
                {t("CharmFinderPage.step2.hint")}
              </span>
              <Button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="h-11 sm:h-9 px-4 text-[13px] font-medium bg-ink text-paper hover:opacity-90 rounded-md gap-2 border-none"
              >
                {isAnalyzing ? (
                  <>
                    <CircleNotch className="w-3.5 h-3.5 animate-spin" />
                    {t("CharmFinderPage.analyzeButton.loading")}
                  </>
                ) : (
                  t("CharmFinderPage.analyzeButton.idle")
                )}
              </Button>
            </div>
          </Card>
        </div>

        {/* RIGHT column — Results */}
        <div ref={resultsRef}>
          <Card radius="md" padding="md" className="min-h-[300px]">
            <div className="flex items-center gap-2.5 mb-1">
              <div
                className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center flex-shrink-0 transition-colors ${
                  setups.length > 0
                    ? "bg-sage-light border border-sage-mid/30 text-sage"
                    : "bg-paper-3 border border-border text-ink-3"
                }`}
              >
                <svg
                  width="13"
                  height="13"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                >
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              </div>
              <div className="text-[14px] font-medium text-ink">
                {t("CharmFinderPage.emptyState.title")}
              </div>
            </div>
            <p className="text-[12px] text-ink-3 mb-4 ml-[38px]">
              {t("CharmFinderPage.emptyState.description")}
            </p>

            {/* Loading */}
            {isAnalyzing && (
              <div
                role="status"
                aria-label={t("CharmFinderPage.results.analyzing")}
                className="flex flex-col items-center justify-center py-16 gap-3"
              >
                <CircleNotch className="w-8 h-8 text-sage animate-spin" />
                <span
                  aria-hidden="true"
                  className="font-mono text-[11px] text-ink-3 tracking-[0.06em] uppercase"
                >
                  {t("CharmFinderPage.results.analyzing")}
                </span>
              </div>
            )}

            {/* Empty state */}
            {!isAnalyzing && setups.length === 0 && (
              <div className="flex flex-col items-center text-center py-10 gap-4">
                <div className="opacity-15">
                  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                    <rect
                      x="20"
                      y="2"
                      width="25"
                      height="25"
                      rx="4"
                      transform="rotate(45 20 20)"
                      fill="var(--color-sage, #4A6741)"
                    />
                    <rect
                      x="20"
                      y="8"
                      width="14"
                      height="14"
                      rx="2"
                      transform="rotate(45 20 20)"
                      fill="var(--color-paper-2)"
                    />
                  </svg>
                </div>
                <div>
                  <div className="text-[13px] font-medium text-ink-2 mb-1.5">
                    {t("CharmFinderPage.emptyState.noAnalysis")}
                  </div>
                  <p className="text-[12px] text-ink-3 leading-relaxed max-w-[260px] mx-auto">
                    {t("CharmFinderPage.emptyState.instruction")}
                  </p>
                </div>
                {/* Tips box */}
                <div className="w-full bg-paper border border-border rounded-[var(--radius-sm)] p-3.5 text-left mt-1">
                  <div className="text-[12px] font-medium text-ink mb-2.5 flex items-center gap-1.5">
                    <span>💡</span> {t("CharmFinderPage.tips.title")}
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {[
                      t("CharmFinderPage.tips.tip1"),
                      t("CharmFinderPage.tips.tip2"),
                      t("CharmFinderPage.tips.tip3"),
                    ].map((tip, i) => (
                      <li
                        key={i}
                        className="flex gap-2 text-[11px] text-ink-3 leading-snug"
                      >
                        <span className="text-sage font-mono text-[10px] mt-0.5 flex-shrink-0">
                          →
                        </span>
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Results Output */}
            {!isAnalyzing && setups.length > 0 && currentSetup && (
              <div>
                {/* Partial results warning banner */}
                {failedCreatures.length > 0 && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center gap-2.5 bg-paper-2 border border-terra rounded-md px-3 py-2.5 mb-4"
                  >
                    <Warning className="w-4 h-4 text-terra flex-shrink-0" />
                    <span className="flex-1 min-w-[160px] font-mono text-[11px] text-ink-2">
                      {t("CharmFinderPage.results.partialWarning", {
                        total: creaturesData.length,
                        matched: creaturesData.filter(
                          (c) => c.data !== undefined,
                        ).length,
                        failed: failedCreatures.length,
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={handleRetryFailed}
                      disabled={isRetrying}
                      className="min-h-11 sm:min-h-0 flex items-center gap-1.5 font-mono text-[10px] text-terra bg-paper border border-terra/40 rounded-full px-3 py-1 cursor-pointer hover:brightness-95 transition-[filter] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isRetrying && (
                        <CircleNotch className="w-3 h-3 animate-spin" />
                      )}
                      {t("CharmFinderPage.results.retryFailed")}
                    </button>
                  </div>
                )}

                {/* Summary tiles */}
                <div className="flex gap-2 mb-4">
                  {[
                    {
                      label: t("CharmFinderPage.results.creatures"),
                      value: creaturesData.length,
                    },
                    {
                      label: t("CharmFinderPage.results.slotsUsed"),
                      value: `${currentSetup.assignments.length} / ${
                        slotBudget === "unlimited" ? "∞" : slotBudget
                      }`,
                    },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="flex-1 bg-paper border border-border rounded-md px-3 py-2.5"
                    >
                      <div className="font-mono text-[18px] font-medium text-ink tracking-[-0.02em] leading-none">
                        {s.value}
                      </div>
                      <div className="font-mono text-[10px] text-ink-3 mt-1">
                        {s.label}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setSetups([]);
                      setCreaturesData([]);
                      setFailedCreatures([]);
                      setAnalyzerText("");
                      setAnalysisError(null);
                    }}
                    className="min-h-11 self-stretch px-3.5 bg-paper border border-border rounded-md font-mono text-[10px] text-ink-3 cursor-pointer hover:brightness-95 transition-[filter]"
                  >
                    {t("CharmFinderPage.results.clear")}
                  </button>
                </div>

                {/* Strategy Tabs */}
                <div className="flex border-b border-border mb-4 overflow-x-auto">
                  {setups.map((setup) => {
                    const isActive = activeStrategy === setup.strategy;
                    return (
                      <button
                        key={setup.strategy}
                        type="button"
                        onClick={() => setActiveStrategy(setup.strategy)}
                        className={cn(
                          "min-h-11 px-4 py-2.5 font-sans text-[12px] font-medium border-b-2 -mb-[2px] whitespace-nowrap transition-colors cursor-pointer",
                          isActive
                            ? "border-sage text-sage font-semibold"
                            : "border-transparent text-ink-3 hover:text-ink-2",
                        )}
                      >
                        <span className="flex items-center gap-1.5">
                          <span>
                            {t(
                              `CharmFinderPage.strategies.${setup.strategy}.title`,
                            )}
                          </span>
                          <span className="font-mono text-[9px] bg-paper border px-1.5 py-0.2 rounded-full">
                            {t("CharmFinderPage.results.efficiency", {
                              pct: setup.efficiency.toFixed(0),
                            })}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Strategy Description */}
                <div className="mb-4 bg-paper border border-border p-3 rounded-md flex items-start gap-2">
                  <Flame
                    className="w-4 h-4 text-sage mt-0.5 flex-shrink-0"
                    weight="fill"
                  />
                  <p className="text-[12px] text-ink-3 leading-relaxed">
                    {t(
                      `CharmFinderPage.strategies.${activeStrategy}.description`,
                    )}
                  </p>
                </div>

                {/* Best config — assignment rows */}
                <div className="divide-y divide-border/40">
                  {creaturesData.map((item, i) => {
                    const assignment = currentSetup.assignments.find(
                      (a) => a.creatureName === item.name,
                    );
                    const assignedCharm = assignment
                      ? CHARMS.find((c) => c.id === assignment.charmId)
                      : null;

                    const maxCount = Math.max(
                      ...creaturesData.map((c) => c.count),
                    );
                    const progress = Math.min(
                      99,
                      Math.round((item.count / Math.max(maxCount, 1)) * 100),
                    );
                    const dotColor = assignedCharm
                      ? CHARM_COLORS[assignedCharm.name] || "#4A6741"
                      : "#aaa";

                    return (
                      <div key={i} className="py-4 space-y-2.5">
                        <div
                          className="grid"
                          style={{
                            gridTemplateColumns: "20px 1fr auto",
                            gap: "10px",
                            alignItems: "center",
                          }}
                        >
                          <span className="font-mono text-[10px] text-ink-3 text-center">
                            {i + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2 mb-1.5">
                              {item.data?.image_url && (
                                <Image
                                  src={item.data.image_url}
                                  alt={item.name}
                                  width={20}
                                  height={20}
                                  className="object-contain flex-shrink-0"
                                  unoptimized
                                />
                              )}
                              <span className="text-[13px] font-medium text-ink capitalize">
                                {item.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-[3px] bg-paper border rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-sage rounded-full transition-all duration-500"
                                  style={{ width: `${progress}%` }}
                                />
                              </div>
                              <span className="font-mono text-[10px] text-ink-3 flex-shrink-0">
                                {item.count.toLocaleString()}x
                              </span>
                            </div>
                          </div>
                          {assignedCharm ? (
                            <div className="flex items-center gap-1.5 bg-sage-light border border-sage-mid/40 px-2.5 py-1 rounded-full">
                              <CharmDot color={dotColor} />
                              <span className="font-mono text-[10px] font-medium whitespace-nowrap text-sage-dark">
                                {assignedCharm.name}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-ink-3">—</span>
                          )}
                        </div>

                        {/* Explained setup details block */}
                        {assignment && (
                          <div className="grid grid-cols-3 gap-2.5 bg-paper border border-border/80 rounded-[var(--radius-sm)] p-2.5 ml-[30px]">
                            <div className="space-y-0.5">
                              <div className="text-[9px] uppercase tracking-wider text-ink-3 font-mono">
                                {t("CharmFinderPage.results.weaknessLabel")}
                              </div>
                              <div className="text-[11px] font-medium text-ink capitalize truncate">
                                {assignment.element
                                  ? `${assignment.element} ${(assignment.elementMod * 100).toFixed(0)}%`
                                  : "—"}
                              </div>
                            </div>
                            <div className="space-y-0.5">
                              <div className="text-[9px] uppercase tracking-wider text-ink-3 font-mono">
                                {t("CharmFinderPage.results.dmgProcLabel")}
                              </div>
                              <div className="text-[11px] font-mono font-medium text-ink truncate">
                                ~{assignment.perProcDamage.toLocaleString()} dmg
                              </div>
                            </div>
                            <div className="space-y-0.5">
                              <div className="text-[9px] uppercase tracking-wider text-ink-3 font-mono">
                                {t("CharmFinderPage.results.procChanceLabel")}
                              </div>
                              <div className="text-[11px] font-mono font-medium text-ink truncate">
                                {(assignment.procChance * 100).toFixed(0)}%
                              </div>
                            </div>
                            <div className="col-span-3 mt-1.5 pt-1.5 border-t border-border/40 text-[10.5px] text-ink-2 italic leading-relaxed">
                              {t(
                                `CharmFinderPage.results.rationales.${assignment.rationale}`,
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Footer note */}
                <div className="mt-4 p-3 bg-sage-light border border-sage-mid/30 rounded-[var(--radius-sm)]">
                  <p className="font-mono text-[10.5px] text-sage leading-relaxed">
                    {t("CharmFinderPage.results.footerNote")}
                  </p>
                </div>
              </div>
            )}
          </Card>
        </div>
        <PartnershipCard placement="charm-finder-results" className="mt-6" />
      </div>
    </div>
  );
}
