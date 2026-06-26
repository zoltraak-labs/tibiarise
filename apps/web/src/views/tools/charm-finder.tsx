"use client";

import { getCreatureDetails } from "@/app/actions/charm-finder";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CHARMS, Charm } from "@/data/charms";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslations } from "next-intl";
import { TibiaWikiCreature } from "@/models/tibia-data.model";
import { useCharmFinderStore } from "@/stores/charm-finder.store";
import { Warning, CircleNotch, Sparkle, TrendUp, Compass } from "@phosphor-icons/react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface CharmConfiguration {
  id: number;
  assignments: Map<string, Charm>; // Creature Name -> Charm
  damagePerProc: Map<string, number>; // Creature Name -> Damage per proc
  totalScore: number;
  efficiency: number; // Percentage relative to best score
}

interface AnalyzedCreature {
  name: string;
  count: number;
  data?: TibiaWikiCreature;
  // bestCharm and score removed from here as they belong to a specific configuration
}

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
      if (!selectedCharms.includes(charm.name)) {
        toggleCharm(charm.name);
      }
    });
  }, [selectedCharms, toggleCharm]);

  const handleClearAll = useCallback(() => {
    CHARMS.forEach((charm) => {
      if (selectedCharms.includes(charm.name)) {
        toggleCharm(charm.name);
      }
    });
  }, [selectedCharms, toggleCharm]);

  // Auto-scroll to results on mobile after analysis
  useEffect(() => {
    if (configurations.length > 0 && resultsRef.current) {
      const isMobile = window.innerWidth < 768;
      if (isMobile) {
        resultsRef.current.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }
  }, [configurations]);

  // toggleCharm removed from here as it comes from store

  const parseLog = (text: string) => {
    // 1. Extract content between "Killed Monsters:" and "Looted Items:" (or end of string)
    // Using [\s\S]*? for multiline non-greedy match
    const sectionRegex = /Killed Monsters:([\s\S]*?)(?:Looted Items:|$)/i;
    const sectionMatch = text.match(sectionRegex);

    if (!sectionMatch) {
      // Fallback: try to match simple lines if headers are missing,
      // but user explicitly said "Killed Monsters" is present.
      // If not found, maybe return empty or try parsing whole text?
      // Let's return empty to be safe as per requirement.
      return [];
    }

    const killedMonstersSection = sectionMatch[1];

    // 2. Parse individual lines in that section
    const lineRegex = /(\d+)x\s+([a-zA-Z\s'-]+)/g;
    const matches = [...killedMonstersSection.matchAll(lineRegex)];
    const creatures: Record<string, number> = {};

    for (const match of matches) {
      const count = parseInt(match[1]);
      const name = match[2].trim();
      if (name.toLowerCase().includes("session")) continue;
      creatures[name] = (creatures[name] || 0) + count;
    }

    return Object.entries(creatures).map(([name, count]) => ({ name, count }));
  };

  const fetchCreatureData = async (
    name: string,
  ): Promise<TibiaWikiCreature | null> => {
    // TibiaWiki handles the title casing in the server action, but we can do it here too if needed.
    // However, it's cleaner to just call the server action.
    try {
      const data = await getCreatureDetails(name);
      return data;
    } catch (error) {
      console.error("Fetch error", error);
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

    let score = 0;
    let damage = 0;
    // HP from TibiaWiki is string with commas, e.g. "2,500"
    const hp =
      typeof creature.hp === "string"
        ? parseInt(creature.hp.replace(/,/g, "")) || 0
        : 0;
    const baseDamage = 0.05 * hp; // 5% of max HP

    if (charm.name === "Overpower") {
      const charHealthDamage = characterHealth * 0.05;
      const monsterMaxDamage = hp * 0.08;
      damage = Math.min(charHealthDamage, monsterMaxDamage);
      score = count * damage;
    } else if (charm.name === "Overflux") {
      const charManaDamage = characterMana * 0.025;
      const monsterMaxDamage = hp * 0.08;
      damage = Math.min(charManaDamage, monsterMaxDamage);
      score = count * damage;
    } else if (charm.type === "Damage" && charm.element) {
      // Check effectiveness using *DmgMod fields
      // Format is "100%", "110%", "0%" (immune)
      // "100%?" means uncertain but usually 100%.
      // We need to map charm element to the correct field
      // 'Ice' -> iceDmgMod

      const modKey =
        `${charm.element.toLowerCase()}DmgMod` as keyof TibiaWikiCreature;
      // @ts-ignore
      const modString = creature[modKey];

      let modifier = 1.0;
      if (typeof modString === "string") {
        // Remove % and ? and parse
        const cleanString = modString.replace("%", "").replace("?", "");
        const percentage = parseInt(cleanString);
        if (!isNaN(percentage)) {
          modifier = percentage / 100;
        }
      }

      // Mitigation calculation
      // Formula: Damage * MitigationMultiplier
      // MitigationMultiplier = 1 - (Mitigation / 100)
      // Where Mitigation is a percentage (e.g. 2.92)

      let mitigation = 0;
      if (creature.mitigation) {
        const mitVal = parseFloat(creature.mitigation);
        if (!isNaN(mitVal)) {
          mitigation = mitVal;
        }
      }
      const mitigationMultiplier = 1 - mitigation / 100;

      damage = baseDamage * modifier * mitigationMultiplier;
      score = count * damage;
    } else if (charm.type === "Critical") {
      // For critical, we estimate equivalent damage
      damage = hp * 0.03;
      score = count * damage;
    } else if (charm.type === "Utility") {
      // Dodge, Parry, Adrenaline Burst, etc.
      // These are useful regardless of element, so give them a positive score
      // Assume roughly 2% effectiveness relative to HP for defensive/utility value
      damage = hp * 0.02;
      score = count * damage;
    }

    return { score, damage };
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
      const parsed = parseLog(analyzerText);

      // Sort by count desc to prioritize checking most killed
      parsed.sort((a, b) => b.count - a.count);

      // Limit to top 15 unique creatures to ensure we cover the important ones
      const topCreatures = parsed.slice(0, 15);

      // 1. Fetch data for all creatures first
      const loadedCreatures: AnalyzedCreature[] = [];

      for (const item of topCreatures) {
        const data = await fetchCreatureData(item.name);
        loadedCreatures.push({
          name: item.name,
          count: item.count,
          data: data || undefined,
        });
      }

      setCreaturesData(loadedCreatures);

      // 2. Global Optimization (Backtracking)
      // We want to find top 3 charm configurations.

      const availableCharms = selectedCharms;
      const creatures = loadedCreatures; // Already sorted by count DESC

      // Limit to top creatures to keep recursion fast.
      const limit = Math.max(12, availableCharms.length + 2);
      const activeCreatures = creatures.slice(0, limit);

      const validSolutions: {
        assignments: Map<string, string>;
        score: number;
      }[] = [];

      const solve = (
        creatureIdx: number,
        currentScore: number,
        currentAssignment: Map<string, string>,
        usedCharms: Set<string>,
      ) => {
        // Base case: processed all active creatures
        if (creatureIdx >= activeCreatures.length) {
          if (currentScore > 0) {
            validSolutions.push({
              assignments: new Map(currentAssignment),
              score: currentScore,
            });
          }
          return;
        }

        const creature = activeCreatures[creatureIdx];

        // Option 1: Don't assign any charm to this creature
        solve(creatureIdx + 1, currentScore, currentAssignment, usedCharms);

        // Option 2: Try assigning each available charm
        if (creature.data) {
          for (const charmName of availableCharms) {
            if (!usedCharms.has(charmName)) {
              const { score } = calculateBestCharm(
                creature.data,
                creature.count,
                charmName,
              );

              if (score > 0) {
                usedCharms.add(charmName);
                currentAssignment.set(creature.name, charmName);

                solve(
                  creatureIdx + 1,
                  currentScore + score,
                  currentAssignment,
                  usedCharms,
                );

                // Backtrack
                usedCharms.delete(charmName);
                currentAssignment.delete(creature.name);
              }
            }
          }
        }
      };

      solve(0, 0, new Map(), new Set());

      // Sort solutions by score DESC
      validSolutions.sort((a, b) => b.score - a.score);

      // Filter to keep top unique solutions (assignments map must be different)
      const uniqueSolutions: {
        assignments: Map<string, string>;
        score: number;
      }[] = [];
      const seenAssignments = new Set<string>();

      for (const sol of validSolutions) {
        // Create a canonical string representation of the assignment for deduplication
        const entries = Array.from(sol.assignments.entries()).sort();
        const key = JSON.stringify(entries);

        if (!seenAssignments.has(key)) {
          seenAssignments.add(key);
          uniqueSolutions.push(sol);
        }

        if (uniqueSolutions.length >= 3) break; // Keep top 3
      }

      // If no solutions found (e.g. no creatures fetched), return empty
      if (uniqueSolutions.length === 0) {
        setConfigurations([]);
        return;
      }

      const bestScore = uniqueSolutions[0].score;

      const finalConfigs: CharmConfiguration[] = uniqueSolutions.map(
        (sol, idx) => {
          const assignments = new Map<string, Charm>();
          const damagePerProc = new Map<string, number>();

          sol.assignments.forEach((charmName, creatureName) => {
            const charm = CHARMS.find((c) => c.name === charmName);
            const creature = loadedCreatures.find(
              (c) => c.name === creatureName,
            );
            if (charm && creature && creature.data) {
              assignments.set(creatureName, charm);
              const { damage } = calculateBestCharm(
                creature.data,
                creature.count,
                charmName,
              );
              damagePerProc.set(creatureName, damage);
            }
          });

          return {
            id: idx,
            assignments,
            damagePerProc,
            totalScore: sol.score,
            efficiency: (sol.score / bestScore) * 100,
          };
        },
      );

      setConfigurations(finalConfigs);
    } catch (error) {
      const errorMessage = t("CharmFinderPage.errors.analyzeError");
      toast.error(errorMessage);
      setAnalysisError(errorMessage);
      console.error(error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Helper to extract the damage mod percentage for circular gauge
  const getElementalModPercent = (creature: TibiaWikiCreature, charm: Charm) => {
    if (!charm.element) return 100;
    const modKey = `${charm.element.toLowerCase()}DmgMod` as keyof TibiaWikiCreature;
    const modString = creature[modKey];
    
    let modifier = 100;
    if (typeof modString === "string") {
      const cleanString = modString.replace("%", "").replace("?", "");
      const percentage = parseInt(cleanString);
      if (!isNaN(percentage)) {
        modifier = percentage;
      }
    }
    return modifier;
  };

  return (
    <div className="mx-auto w-full min-h-[85vh] flex flex-col gap-10 container py-6 max-w-6xl animate-fade-in">
      <div className="w-full">
        <SharedBreadcrumb
          items={[
            { label: t("ToolsPage.title"), href: "/tools" },
            { label: t("CharmFinderPage.title") },
          ]}
          className="mb-1"
        />
      </div>

      {/* Hero Title */}
      <div className="text-center space-y-4 max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium tracking-wide text-primary uppercase">
          <Sparkle className="h-3 w-3" /> {t("CharmFinderPage.title")}
        </div>
        <h2 className="text-3xl md:text-5xl font-black tracking-tight text-foreground drop-shadow-sm">
          {t("CharmFinderPage.title")}
        </h2>
        <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
          {t("CharmFinderPage.description")}
        </p>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Configuration */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Step 1: Select Charms */}
          <Card className="glass-premium border border-white/10 bg-white/[0.02] shadow-2xl rounded-3xl overflow-hidden">
            <CardHeader className="border-b border-white/5 pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-base font-bold text-white flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/25 text-xs text-primary font-bold">1</span>
                    {t("CharmFinderPage.step1.title")}
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    {t("CharmFinderPage.step1.description")}
                  </CardDescription>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAll}
                    className="text-[10px] h-7 px-2.5 rounded-lg border-white/10 bg-white/5 text-white hover:bg-white/10 transition-all hover-lift"
                  >
                    {t("CharmFinderPage.selectAll")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClearAll}
                    className="text-[10px] h-7 px-2.5 rounded-lg border-white/10 bg-white/5 text-white hover:bg-white/10 transition-all hover-lift"
                  >
                    {t("CharmFinderPage.clearAll")}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <TooltipProvider>
                <div className="grid grid-cols-2 gap-2">
                  {CHARMS.map((charm) => {
                    const isSelected = selectedCharms.includes(charm.name);
                    const translatedDescription = t(charm.description);

                    return (
                      <Tooltip key={charm.name}>
                        <TooltipTrigger asChild>
                          <div
                            onClick={() => toggleCharm(charm.name)}
                            className={`flex items-center space-x-3 p-2.5 rounded-xl border cursor-pointer select-none transition-all duration-200 hover-lift ${
                              isSelected 
                                ? "bg-primary/10 border-primary/30" 
                                : "bg-black/30 border-white/5 hover:bg-black/40 hover:border-white/10"
                            }`}
                          >
                            <Checkbox
                              id={`charm-${charm.name}`}
                              checked={isSelected}
                              onCheckedChange={() => {}} // handled by click container
                              className="pointer-events-none border-white/20 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                            />
                            <Label
                              htmlFor={`charm-${charm.name}`}
                              className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-white/90 pointer-events-none"
                            >
                              <Image
                                src={charm.image}
                                alt={charm.name}
                                width={20}
                                height={20}
                                className="object-contain w-5 h-5 shrink-0"
                              />
                              {charm.name}
                            </Label>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent className="bg-black/95 border-white/10 text-white max-w-xs font-bold text-xs p-3">
                          {translatedDescription}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </TooltipProvider>

              {/* Dynamic Health & Mana settings */}
              {(selectedCharms.includes("Overpower") || selectedCharms.includes("Overflux")) && (
                <div className="mt-4 flex flex-col gap-4 border-t border-white/5 pt-4 sm:flex-row">
                  {selectedCharms.includes("Overpower") && (
                    <div className="flex-1 space-y-2">
                      <Label htmlFor="character-health" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{t("CharmFinderPage.characterHP")}</Label>
                      <Input
                        id="character-health"
                        type="number"
                        placeholder={t("CharmFinderPage.form.hp.placeholder")}
                        value={characterHealth || ""}
                        onChange={(e) => setCharacterHealth(parseInt(e.target.value) || 0)}
                        className="h-10 rounded-xl bg-black/40 border-white/10 text-white focus:ring-1 focus:ring-primary focus:border-primary"
                        min="0"
                      />
                    </div>
                  )}
                  {selectedCharms.includes("Overflux") && (
                    <div className="flex-1 space-y-2">
                      <Label htmlFor="character-mana" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{t("CharmFinderPage.characterMana")}</Label>
                      <Input
                        id="character-mana"
                        type="number"
                        placeholder={t("CharmFinderPage.form.mana.placeholder")}
                        value={characterMana || ""}
                        onChange={(e) => setCharacterMana(parseInt(e.target.value) || 0)}
                        className="h-10 rounded-xl bg-black/40 border-white/10 text-white focus:ring-1 focus:ring-secondary focus:border-secondary"
                        min="0"
                      />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Step 2: Paste Hunt Analyzer */}
          <Card className="glass-premium border border-white/10 bg-white/[0.02] shadow-2xl rounded-3xl overflow-hidden">
            <CardHeader className="border-b border-white/5 pb-4">
              <CardTitle className="text-base font-bold text-white flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary/25 text-xs text-secondary font-bold">2</span>
                {t("CharmFinderPage.step2.title")}
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                {t("CharmFinderPage.step2.description")}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <Textarea
                placeholder={`Paste your Hunt Analyzer session data here.\n\nExample:\nSession data: From 2023-09-13, 10:35:02 to 2023-09-13, 11:40:55\nKilled Monsters:\n251x darklight striker\n120x darklight emissary\n95x darklight construct...`}
                className="min-h-[180px] bg-black/40 border-white/10 text-white text-xs font-mono rounded-2xl p-4 focus-visible:ring-secondary/50 focus-visible:ring-offset-0 focus:border-secondary"
                value={analyzerText}
                onChange={(e) => setAnalyzerText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    handleAnalyze();
                  }
                }}
              />
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                <span className="text-[10px] text-muted-foreground font-semibold">
                  {t("CharmFinderPage.step2.hint")}
                </span>
                <Button
                  onClick={handleAnalyze}
                  disabled={isAnalyzing}
                  className="w-full sm:w-auto min-w-[160px] rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold hover-lift"
                >
                  {isAnalyzing ? (
                    <>
                      <CircleNotch className="mr-2 h-4 w-4 animate-spin text-black" />
                      {t("CharmFinderPage.analyzeButton.loading")}
                    </>
                  ) : (
                    t("CharmFinderPage.analyzeButton.idle")
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Analysis Results */}
        <div ref={resultsRef} className="lg:col-span-7 space-y-6">
          
          {analysisError && (
            <Card className="border-rose-500/20 bg-rose-500/5 text-rose-200">
              <CardContent className="flex items-center gap-3 p-4">
                <Warning className="w-5 h-5 text-rose-400 flex-shrink-0" />
                <p className="text-xs font-medium">{analysisError}</p>
              </CardContent>
            </Card>
          )}

          {configurations.length > 0 && creaturesData.length > 0 ? (
            <div className="space-y-8">
              
              {/* Best recommendation card */}
              <div className="relative group overflow-hidden">
                <div className="absolute -inset-1 bg-primary/20 rounded-[2.1rem] blur-xl opacity-20 group-hover:opacity-30 transition duration-500" />

                <Card className="glass-premium border-2 border-primary/40 bg-white/[0.02] backdrop-blur-md rounded-3xl overflow-hidden relative">
                  <CardHeader className="border-b border-white/5 pb-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg font-black text-foreground">{t("CharmFinderPage.results.optimalTitle")}</CardTitle>
                        <CardDescription className="text-xs text-muted-foreground mt-0.5">
                          {t("CharmFinderPage.results.optimalDescription")}
                        </CardDescription>
                      </div>
                      <Badge className="bg-primary text-primary-foreground font-black py-1 px-3 shadow-md">
                        {t("CharmFinderPage.results.efficiency")}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="space-y-4">
                      {creaturesData.map((item, idx) => {
                        const bestConfig = configurations[0];
                        const assignedCharm = bestConfig.assignments.get(item.name);
                        const damage = bestConfig.damagePerProc.get(item.name);

                        // Weakness and immunities
                        const weaknesses = item.data?.weakness || [];
                        const immunities = item.data?.immune || [];

                        // Circle gauge values if charm element exists
                        let percent = 100;
                        if (item.data && assignedCharm) {
                          percent = getElementalModPercent(item.data, assignedCharm);
                        }

                        // SVG Circular gauge properties
                        const radius = 22;
                        const strokeWidth = 3.5;
                        const circumference = 2 * Math.PI * radius;
                        // Limit to maximum 150% visual cap
                        const fillPercent = Math.min(150, percent);
                        const strokeDashoffset = circumference - (fillPercent / 150) * circumference;

                        return (
                          <div
                            key={idx}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4 last:border-0 last:pb-0"
                          >
                            <div className="flex items-start gap-4">
                              {item.data?.image_url ? (
                                <div className="h-12 w-12 bg-black/40 border border-white/5 rounded-xl flex items-center justify-center overflow-hidden shrink-0">
                                  <Image
                                    src={item.data.image_url}
                                    alt={item.name}
                                    width={44}
                                    height={44}
                                    className="object-contain"
                                    unoptimized
                                  />
                                </div>
                              ) : (
                                <div className="h-12 w-12 bg-black/40 border border-white/5 rounded-xl flex items-center justify-center shrink-0">
                                  <span className="text-white/20 text-xs font-black">?</span>
                                </div>
                              )}
                              
                              <div className="space-y-1.5">
                                <h4 className="font-extrabold capitalize text-white text-sm">
                                  {item.name}
                                </h4>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[10px] font-bold text-muted-foreground">
                                    {t("CharmFinderPage.results.kills", { count: item.count })}
                                  </span>
                                  {weaknesses.length > 0 && (
                                    <span className="text-[9px] font-black text-success bg-success/10 px-2 py-0.5 rounded-full border border-success/10 capitalize">
                                      {t("CharmFinderPage.results.weak")} {weaknesses.join(", ")}
                                    </span>
                                  )}
                                  {immunities.length > 0 && (
                                    <span className="text-[9px] font-black text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/10 capitalize">
                                      {t("CharmFinderPage.results.immune")} {immunities.join(", ")}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Bestiary Ring (Circular Gauge) + Charm Assignment */}
                            <div className="flex items-center gap-3 self-end sm:self-center">
                              {assignedCharm ? (
                                <>
                                  <div className="text-right">
                                    <div className="font-extrabold text-primary text-sm">
                                      {assignedCharm.name}
                                    </div>
                                    <div className="text-[10px] text-muted-foreground font-semibold">
                                      {damage
                                        ? t("CharmFinderPage.results.dmgPerProc", { n: Math.round(damage) })
                                        : assignedCharm.element || assignedCharm.type}
                                    </div>
                                  </div>

                                  {/* Circular Runic SVG Ring */}
                                  <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
                                    <svg className="absolute w-full h-full transform -rotate-90">
                                      {/* Background circle */}
                                      <circle
                                        cx="24"
                                        cy="24"
                                        r={radius}
                                        fill="transparent"
                                        stroke="rgba(255, 255, 255, 0.05)"
                                        strokeWidth={strokeWidth}
                                      />
                                      {/* Foreground glow ring */}
                                      <circle
                                        cx="24"
                                        cy="24"
                                        r={radius}
                                        fill="transparent"
                                        stroke={percent > 100 ? "#34D399" : "var(--primary)"}
                                        strokeWidth={strokeWidth}
                                        strokeDasharray={circumference}
                                        strokeDashoffset={strokeDashoffset}
                                        strokeLinecap="round"
                                        className="transition-all duration-500"
                                      />
                                    </svg>
                                    
                                    {/* Centered Charm Image */}
                                    <div className="h-8 w-8 rounded-full overflow-hidden flex items-center justify-center bg-black/60 border border-white/10 z-10">
                                      <Image
                                        src={assignedCharm.image}
                                        alt={assignedCharm.name}
                                        width={20}
                                        height={20}
                                        className="object-contain"
                                      />
                                    </div>
                                    
                                    {/* Tiny element percentage pill */}
                                    <div className="absolute -bottom-1.5 -right-1 bg-black border border-white/10 rounded-full px-1 py-0.5 text-[8px] font-black font-mono text-white/90">
                                      {percent}%
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <span className="text-xs text-muted-foreground bg-white/5 border border-white/5 py-1 px-3 rounded-xl font-medium">
                                  {selectedCharms.length > 0 ? t("CharmFinderPage.results.noCharm") : t("CharmFinderPage.results.selectCharms")}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Alternatives Accordion */}
              {configurations.length > 1 && (
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2 border-b border-white/10 pb-2">
                    <TrendUp className="h-4 w-4 text-secondary" /> {t("CharmFinderPage.results.alternativeTitle")}
                  </h3>
                  
                  <Accordion type="single" collapsible className="w-full space-y-2">
                    {configurations.slice(1).map((config) => (
                      <AccordionItem 
                        key={config.id} 
                        value={`item-${config.id}`}
                        className="glass-premium border border-white/5 bg-white/[0.01] rounded-2xl overflow-hidden px-4"
                      >
                        <AccordionTrigger className="hover:no-underline py-4">
                          <div className="flex items-center justify-between w-full pr-4 text-left">
                            <span className="text-sm font-bold text-white">{t("CharmFinderPage.results.option", { n: config.id + 1 })}</span>
                            <Badge className="bg-white/5 border border-white/10 text-white font-extrabold">
                              {config.efficiency.toFixed(1)}% Efficiency
                            </Badge>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="pb-4 space-y-4 pt-2 border-t border-white/5">
                          <p className="text-xs text-muted-foreground">
                            {t("CharmFinderPage.results.alternativeDescription", { score: Math.round(config.totalScore), pct: (100 - config.efficiency).toFixed(1) })}
                          </p>
                          
                          <div className="space-y-3">
                            {creaturesData.map((item, idx) => {
                              const assignedCharm = config.assignments.get(item.name);
                              const damage = config.damagePerProc.get(item.name);
                              const bestConfigCharm = configurations[0].assignments.get(item.name);
                              const isDifferent = assignedCharm?.name !== bestConfigCharm?.name;

                              return (
                                <div
                                  key={idx}
                                  className={`flex items-center justify-between border-b border-white/5 py-2 last:border-0 last:pb-0 ${
                                    isDifferent ? "bg-orange-500/5 border-orange-500/10 -mx-3 px-3 rounded-xl" : ""
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    {item.data?.image_url && (
                                      <Image
                                        src={item.data.image_url}
                                        alt={item.name}
                                        width={24}
                                        height={24}
                                        className="object-contain"
                                        unoptimized
                                      />
                                    )}
                                    <span className="capitalize text-xs font-semibold text-white/90">
                                      {item.name}
                                    </span>
                                  </div>
                                  
                                  <div className="text-right">
                                    {assignedCharm ? (
                                      <div className="flex items-center justify-end gap-2">
                                        <div className="text-right">
                                          <div className={`text-xs font-extrabold ${isDifferent ? "text-orange-400" : "text-muted-foreground"}`}>
                                            {assignedCharm.name}
                                          </div>
                                          <div className="text-[9px] text-muted-foreground font-mono">
                                            {damage ? `~${Math.round(damage)} dmg` : ""}
                                          </div>
                                        </div>
                                        <Image
                                          src={assignedCharm.image}
                                          alt={assignedCharm.name}
                                          width={20}
                                          height={20}
                                          className="object-contain w-5 h-5 shrink-0"
                                        />
                                      </div>
                                    ) : (
                                      <span className="text-xs text-muted-foreground">-</span>
                                    )}
                                  </div>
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
          ) : !analysisError ? (
            
            /* Initial / Empty State */
            <Card className="glass-premium border border-white/10 bg-white/[0.02] shadow-2xl rounded-3xl h-full">
              <CardHeader className="border-b border-white/5 pb-4">
                <CardTitle className="text-base font-bold text-white flex items-center gap-2">
                  <Compass className="h-5 w-5 text-muted-foreground/40" /> {t("CharmFinderPage.emptyState.title")}
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                  {t("CharmFinderPage.emptyState.description")}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-8">
                <div className="flex flex-col items-center justify-center text-center text-muted-foreground py-10 space-y-6">
                  <div className="h-16 w-16 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-center text-white/30 shadow-inner">
                    <Sparkle className="w-8 h-8 text-muted-foreground/30" />
                  </div>
                  <div className="space-y-2">
                    <p className="font-extrabold text-white">{t("CharmFinderPage.emptyState.noAnalysis")}</p>
                    <p className="text-xs max-w-xs text-muted-foreground leading-relaxed">
                      {t("CharmFinderPage.emptyState.instruction")}
                    </p>
                  </div>
                  
                  <div className="text-[10px] space-y-2 bg-black/40 p-4 rounded-2xl border border-white/5 max-w-sm w-full shadow-inner">
                    <p className="font-bold text-primary flex items-center justify-center gap-1.5">{t("CharmFinderPage.tips.title")}</p>
                    <ul className="text-left list-disc list-inside space-y-1 text-muted-foreground font-semibold">
                      <li>{t("CharmFinderPage.tips.tip1")}</li>
                      <li>{t("CharmFinderPage.tips.tip2")}</li>
                      <li>{t("CharmFinderPage.tips.tip3")}</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}

        </div>
      </div>
    </div>
  );
}
