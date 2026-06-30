"use client";

import { getCreatureDetails } from "@/app/actions/charm-finder";
import { Link } from "@/i18n/routing";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@tibiarise/ui";
import { Button, Card, Checkbox, Input, Label, Textarea } from "@tibiarise/ui";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@tibiarise/ui";
import { CHARMS, Charm } from "@/data/charms";
import { useTranslations } from "next-intl";
import { TibiaWikiCreature } from "@/models/tibia-data.model";
import { useCharmFinderStore } from "@/stores/charm-finder.store";
import {
  Warning,
  CircleNotch,
  Star,
  TrendUp,
  Diamond,
} from "@phosphor-icons/react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface CharmConfiguration {
  id: number;
  assignments: Map<string, Charm>;
  damagePerProc: Map<string, number>;
  totalScore: number;
  efficiency: number;
}

interface AnalyzedCreature {
  name: string;
  count: number;
  data?: TibiaWikiCreature;
}

// Small colored diamond icon matching the design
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

export default function CharmFinderView() {
  const {
    selectedCharms,
    toggleCharm,
    characterHealth,
    characterMana,
    setCharacterHealth,
    setCharacterMana,
  } = useCharmFinderStore();
  const t = useTranslations();
  const [analyzerText, setAnalyzerText] = useState("");
  const [creaturesData, setCreaturesData] = useState<AnalyzedCreature[]>([]);
  const [configurations, setConfigurations] = useState<CharmConfiguration[]>(
    [],
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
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
    if (configurations.length > 0 && resultsRef.current) {
      if (window.innerWidth < 768)
        resultsRef.current.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
    }
  }, [configurations]);

  const parseLog = (text: string) => {
    const sectionMatch = text.match(
      /Killed Monsters:([\s\S]*?)(?:Looted Items:|$)/i,
    );
    if (!sectionMatch) return [];
    const creatures: Record<string, number> = {};
    for (const match of [
      ...sectionMatch[1].matchAll(/(\d+)x\s+([a-zA-Z\s'-]+)/g),
    ]) {
      const name = match[2].trim();
      if (!name.toLowerCase().includes("session"))
        creatures[name] = (creatures[name] || 0) + parseInt(match[1]);
    }
    return Object.entries(creatures).map(([name, count]) => ({ name, count }));
  };

  const fetchCreatureData = async (
    name: string,
  ): Promise<TibiaWikiCreature | null> => {
    try {
      return await getCreatureDetails(name);
    } catch {
      return null;
    }
  };

  const calculateBestCharm = (
    creature: TibiaWikiCreature,
    count: number,
    charmName: string,
  ) => {
    const charm = CHARMS.find((c) => c.name === charmName);
    if (!charm) return { score: 0, damage: 0 };
    const hp =
      typeof creature.hp === "string"
        ? parseInt(creature.hp.replace(/,/g, "")) || 0
        : 0;
    const baseDamage = 0.05 * hp;
    let score = 0,
      damage = 0;

    if (charm.name === "Overpower") {
      damage = Math.min(characterHealth * 0.05, hp * 0.08);
      score = count * damage;
    } else if (charm.name === "Overflux") {
      damage = Math.min(characterMana * 0.025, hp * 0.08);
      score = count * damage;
    } else if (charm.type === "Damage" && charm.element) {
      const modKey =
        `${charm.element.toLowerCase()}DmgMod` as keyof TibiaWikiCreature;
      // @ts-ignore
      const modString = creature[modKey];
      let modifier = 1.0;
      if (typeof modString === "string") {
        const pct = parseInt(modString.replace("%", "").replace("?", ""));
        if (!isNaN(pct)) modifier = pct / 100;
      }
      const mitigation = creature.mitigation
        ? parseFloat(creature.mitigation) || 0
        : 0;
      damage = baseDamage * modifier * (1 - mitigation / 100);
      score = count * damage;
    } else if (charm.type === "Critical") {
      damage = hp * 0.03;
      score = count * damage;
    } else if (charm.type === "Utility") {
      damage = hp * 0.02;
      score = count * damage;
    }
    return { score, damage };
  };

  const getElementalModPercent = (
    creature: TibiaWikiCreature,
    charm: Charm,
  ) => {
    if (!charm.element) return 100;
    const modKey =
      `${charm.element.toLowerCase()}DmgMod` as keyof TibiaWikiCreature;
    // @ts-ignore
    const modString = creature[modKey];
    if (typeof modString === "string") {
      const pct = parseInt(modString.replace("%", "").replace("?", ""));
      if (!isNaN(pct)) return pct;
    }
    return 100;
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

    setIsAnalyzing(true);
    setAnalysisError(null);
    setCreaturesData([]);
    setConfigurations([]);

    try {
      const parsed = parseLog(analyzerText)
        .sort((a, b) => b.count - a.count)
        .slice(0, 15);
      const loadedCreatures: AnalyzedCreature[] = [];
      for (const item of parsed) {
        const data = await fetchCreatureData(item.name);
        loadedCreatures.push({
          name: item.name,
          count: item.count,
          data: data || undefined,
        });
      }
      setCreaturesData(loadedCreatures);

      const activeCreatures = loadedCreatures.slice(
        0,
        Math.max(12, selectedCharms.length + 2),
      );
      const validSolutions: {
        assignments: Map<string, string>;
        score: number;
      }[] = [];

      const solve = (
        idx: number,
        score: number,
        assignment: Map<string, string>,
        used: Set<string>,
      ) => {
        if (idx >= activeCreatures.length) {
          if (score > 0)
            validSolutions.push({ assignments: new Map(assignment), score });
          return;
        }
        const creature = activeCreatures[idx];
        solve(idx + 1, score, assignment, used);
        if (creature.data) {
          for (const charmName of selectedCharms) {
            if (!used.has(charmName)) {
              const { score: s } = calculateBestCharm(
                creature.data,
                creature.count,
                charmName,
              );
              if (s > 0) {
                used.add(charmName);
                assignment.set(creature.name, charmName);
                solve(idx + 1, score + s, assignment, used);
                used.delete(charmName);
                assignment.delete(creature.name);
              }
            }
          }
        }
      };
      solve(0, 0, new Map(), new Set());

      validSolutions.sort((a, b) => b.score - a.score);
      const unique: typeof validSolutions = [];
      const seen = new Set<string>();
      for (const sol of validSolutions) {
        const key = JSON.stringify(
          Array.from(sol.assignments.entries()).sort(),
        );
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(sol);
        }
        if (unique.length >= 3) break;
      }

      if (!unique.length) {
        setConfigurations([]);
        return;
      }
      const bestScore = unique[0].score;

      setConfigurations(
        unique.map((sol, idx) => {
          const assignments = new Map<string, Charm>();
          const damagePerProc = new Map<string, number>();
          sol.assignments.forEach((charmName, creatureName) => {
            const charm = CHARMS.find((c) => c.name === charmName);
            const creature = loadedCreatures.find(
              (c) => c.name === creatureName,
            );
            if (charm && creature?.data) {
              assignments.set(creatureName, charm);
              damagePerProc.set(
                creatureName,
                calculateBestCharm(creature.data, creature.count, charmName)
                  .damage,
              );
            }
          });
          return {
            id: idx,
            assignments,
            damagePerProc,
            totalScore: sol.score,
            efficiency: (sol.score / bestScore) * 100,
          };
        }),
      );
    } catch (error) {
      const msg = t("CharmFinderPage.errors.analyzeError");
      toast.error(msg);
      setAnalysisError(msg);
      console.error(error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const unlockedCount = selectedCharms.length;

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
          {/* Card 1: Unlocked Charms */}
          <Card radius="md" padding="md">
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
                  onClick={handleSelectAll}
                  className="font-mono text-[10px] text-sage bg-sage-light border border-sage-mid/40 rounded-full px-2.5 py-1 cursor-pointer hover:brightness-95 transition-[filter]"
                >
                  {t("CharmFinderPage.selectAll")}
                </button>
                <button
                  onClick={handleClearAll}
                  className="font-mono text-[10px] text-ink-3 bg-paper-3 border border-border rounded-full px-2.5 py-1 cursor-pointer hover:brightness-95 transition-[filter]"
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
                  {unlockedCount} selecionado{unlockedCount !== 1 ? "s" : ""}.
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
                        <div
                          onClick={() => toggleCharm(charm.name)}
                          className={cn(
                            "flex items-center gap-2 px-3 py-2 rounded-[var(--radius-sm)] cursor-pointer select-none transition-colors border",
                            isSelected
                              ? "bg-sage-light border-sage-mid"
                              : "bg-paper-3 border-border",
                          )}
                        >
                          {/* Checkbox */}
                          <div
                            className={cn(
                              "flex-shrink-0 w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center transition-colors",
                              isSelected
                                ? "border-sage bg-sage"
                                : "border-border-strong bg-transparent",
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
                        </div>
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
                    <Label className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-3">
                      {t("CharmFinderPage.characterHP")}
                    </Label>
                    <Input
                      type="number"
                      placeholder={t("CharmFinderPage.form.hp.placeholder")}
                      value={characterHealth || ""}
                      onChange={(e) =>
                        setCharacterHealth(parseInt(e.target.value) || 0)
                      }
                      className="h-9 text-[13px]"
                      min="0"
                    />
                  </div>
                )}
                {selectedCharms.includes("Overflux") && (
                  <div className="flex-1 space-y-1.5">
                    <Label className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-3">
                      {t("CharmFinderPage.characterMana")}
                    </Label>
                    <Input
                      type="number"
                      placeholder={t("CharmFinderPage.form.mana.placeholder")}
                      value={characterMana || ""}
                      onChange={(e) =>
                        setCharacterMana(parseInt(e.target.value) || 0)
                      }
                      className="h-9 text-[13px]"
                      min="0"
                    />
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Card 2: Hunt Log */}
          <Card radius="md" padding="md">
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-7 h-7 rounded-[var(--radius-sm)] bg-paper-3 border border-border flex items-center justify-center text-ink-3 flex-shrink-0">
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
              placeholder={`Paste your Hunt Analyzer session data here.\n\nExample:\nSession data: From 2023-09-13, 10:35:02 to 2023-09-13, 11:40:55\nKilled Monsters:\n251x darklight striker\n120x darklight emissary\n95x darklight construct...`}
              className="min-h-[160px] font-mono text-[11.5px] bg-paper border-border-strong rounded-[var(--radius-sm)] resize-y focus-visible:ring-sage/30 focus-visible:border-sage/50"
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
                className="h-9 px-4 text-[13px] font-medium bg-ink text-paper hover:opacity-90 rounded-[var(--radius-sm)] gap-2 border-none"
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
                className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center flex-shrink-0 transition-colors ${configurations.length > 0 ? "bg-sage-light border border-sage-mid/30 text-sage" : "bg-paper-3 border border-border text-ink-3"}`}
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
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <CircleNotch className="w-8 h-8 text-sage animate-spin" />
                <span className="font-mono text-[11px] text-ink-3 tracking-[0.06em] uppercase">
                  Analisando hunt…
                </span>
              </div>
            )}

            {/* Empty state */}
            {!isAnalyzing && configurations.length === 0 && (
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
                <div className="w-full bg-paper-3 border border-border rounded-[var(--radius-sm)] p-3.5 text-left mt-1">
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

            {/* Results */}
            {!isAnalyzing && configurations.length > 0 && (
              <div>
                {/* Summary tiles */}
                <div className="flex gap-2 mb-4">
                  {[
                    { label: "Criaturas", value: creaturesData.length },
                    {
                      label: "Slots usados",
                      value: `${configurations[0].assignments.size} / ${selectedCharms.length}`,
                    },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="flex-1 bg-paper-3 border border-border rounded-[var(--radius-sm)] px-3 py-2.5"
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
                    onClick={() => {
                      setConfigurations([]);
                      setCreaturesData([]);
                      setAnalyzerText("");
                      setAnalysisError(null);
                    }}
                    className="self-stretch px-3.5 bg-paper-3 border border-border rounded-[var(--radius-sm)] font-mono text-[10px] text-ink-3 cursor-pointer hover:brightness-95 transition-[filter]"
                  >
                    Limpar
                  </button>
                </div>

                {/* Best config — assignment rows */}
                <div className="divide-y divide-border/40">
                  {creaturesData.map((item, i) => {
                    const assignedCharm = configurations[0].assignments.get(
                      item.name,
                    );
                    const damage = configurations[0].damagePerProc.get(
                      item.name,
                    );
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
                      <div
                        key={i}
                        className="grid py-2.5"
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
                            <div className="flex-1 h-[3px] bg-paper-3 rounded-full overflow-hidden">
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
                            <span
                              className="font-mono text-[10px] font-medium whitespace-nowrap"
                              style={{
                                color: "var(--color-sage-dark, #2d3f2a)",
                              }}
                            >
                              {assignedCharm.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-ink-3">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Footer note */}
                <div className="mt-4 p-3 bg-sage-light border border-sage-mid/30 rounded-[var(--radius-sm)]">
                  <p className="font-mono text-[10.5px] text-sage leading-relaxed">
                    A barra de progresso estima a eficiência relativa com base
                    nos kills da sessão. Resultados podem variar conforme kills
                    anteriores.
                  </p>
                </div>

                {/* Alternative configs */}
                {configurations.length > 1 && (
                  <div className="mt-5 pt-4 border-t border-border">
                    <div className="text-[12px] font-medium text-ink mb-3 flex items-center gap-1.5">
                      <TrendUp className="w-3.5 h-3.5 text-sage" />
                      {t("CharmFinderPage.results.alternativeTitle")}
                    </div>
                    <Accordion
                      type="single"
                      collapsible
                      className="space-y-1.5"
                    >
                      {configurations.slice(1).map((config) => (
                        <AccordionItem
                          key={config.id}
                          value={`item-${config.id}`}
                          className="bg-paper-3 border border-border rounded-[var(--radius-sm)] overflow-hidden px-3"
                        >
                          <AccordionTrigger className="hover:no-underline py-3 text-[13px] font-medium">
                            <div className="flex items-center justify-between w-full pr-3">
                              <span className="text-ink">
                                {t("CharmFinderPage.results.option", {
                                  n: config.id + 1,
                                })}
                              </span>
                              <span className="font-mono text-[10px] bg-paper-2 border border-border px-2 py-0.5 rounded-full text-ink-3">
                                {config.efficiency.toFixed(1)}%
                              </span>
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="pb-3 pt-2 border-t border-border/40">
                            <div className="space-y-2">
                              {creaturesData.map((item, idx) => {
                                const assignedCharm = config.assignments.get(
                                  item.name,
                                );
                                const bestCharm =
                                  configurations[0].assignments.get(item.name);
                                const isDiff =
                                  assignedCharm?.name !== bestCharm?.name;
                                return (
                                  <div
                                    key={idx}
                                    className={cn(
                                      "flex items-center justify-between py-1.5",
                                      isDiff ? "text-terra" : "",
                                    )}
                                  >
                                    <div className="flex items-center gap-2">
                                      {item.data?.image_url && (
                                        <Image
                                          src={item.data.image_url}
                                          alt={item.name}
                                          width={18}
                                          height={18}
                                          className="object-contain"
                                          unoptimized
                                        />
                                      )}
                                      <span className="capitalize text-[12px] text-ink-2">
                                        {item.name}
                                      </span>
                                    </div>
                                    {assignedCharm ? (
                                      <div className="flex items-center gap-1.5">
                                        <span
                                          className={cn(
                                            "font-mono text-[11px] font-medium",
                                            isDiff
                                              ? "text-terra"
                                              : "text-ink-3",
                                          )}
                                        >
                                          {assignedCharm.name}
                                        </span>
                                        <CharmDot
                                          color={
                                            CHARM_COLORS[assignedCharm.name] ||
                                            "#4A6741"
                                          }
                                        />
                                      </div>
                                    ) : (
                                      <span className="text-ink-3 text-[11px]">
                                        —
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
