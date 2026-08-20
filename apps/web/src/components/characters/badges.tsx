"use client";

import { InfoIcon as Info } from "@phosphor-icons/react";
import {
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useGetCharacterData } from "@/queries/character-data.queries";
import {
  type Badge,
  type BadgeId,
  type BadgeRarity,
  type BadgeTier,
  calculateBadges,
} from "@/utils/calculate-badges";

// ── Tier visual tokens ────────────────────────────────────────────────────────
const TIER_STYLE: Record<
  BadgeTier,
  { bg: string; color: string; border: string }
> = {
  none: {
    bg: "var(--paper-3)",
    color: "var(--ink-3)",
    border: "var(--border)",
  },
  novato: {
    bg: "var(--badge-bronze-bg)",
    color: "var(--badge-bronze-color)",
    border: "var(--badge-bronze-border)",
  },
  cacador: {
    bg: "var(--badge-silver-bg)",
    color: "var(--badge-silver-color)",
    border: "var(--badge-silver-border)",
  },
  veterano: {
    bg: "var(--badge-gold-bg)",
    color: "var(--badge-gold-color)",
    border: "var(--badge-gold-border)",
  },
  mestre: {
    bg: "var(--badge-sapphire-bg)",
    color: "var(--badge-sapphire-color)",
    border: "var(--badge-sapphire-border)",
  },
  lendario: {
    bg: "var(--sage-light)",
    color: "var(--sage-dark)",
    border: "rgba(74,103,65,0.25)",
  },
};

const RARITY_BADGE_STYLE: Record<BadgeRarity, { bg: string; color: string }> = {
  common: { bg: "var(--paper-3)", color: "var(--ink-3)" },
  rare: {
    bg: "var(--badge-sapphire-bg)",
    color: "var(--badge-sapphire-color)",
  },
  epic: { bg: "var(--sage-light)", color: "var(--sage-dark)" },
  legendary: { bg: "var(--ink)", color: "var(--paper)" },
};

// ── Guide data ────────────────────────────────────────────────────────────────
type GuideUnit = "days" | "levels" | "xp" | "multiplier";

type GuideTier = {
  tier: Exclude<BadgeTier, "none">;
  amount: number;
  unit: GuideUnit;
};

type GuideEntry = {
  id: BadgeId;
  rarity: BadgeRarity;
  iconSymbol: string;
  iconBg: string;
  iconColor: string;
  tiers: GuideTier[];
};

type GuideSection = {
  /** Key under `Badges.guide.sections`. */
  id: string;
  entries: GuideEntry[];
};

const GUIDE_TIER_ORDER = [
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
] as const satisfies ReadonlyArray<Exclude<BadgeTier, "none">>;

/**
 * Thresholds shown in the guide.
 *
 * `id` is typed as BadgeId so the guide cannot advertise an achievement that
 * calculateBadges has no way to award. It previously documented eight, three of
 * which (`elite`, `cacador_de_ouro`, `forca_do_grupo`) had no BadgeId and were
 * unreachable by anyone.
 *
 * Thresholds are numbers plus a unit rather than pre-rendered strings, so the
 * guide reads the same in every locale.
 */
const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "consistency",
    entries: [
      {
        id: "sem_intervalo",
        rarity: "epic",
        iconSymbol: "\u25b2",
        iconBg: "var(--terra-light)",
        iconColor: "var(--terra)",
        tiers: [
          { tier: "novato", amount: 7, unit: "days" },
          { tier: "cacador", amount: 30, unit: "days" },
          { tier: "veterano", amount: 90, unit: "days" },
          { tier: "mestre", amount: 180, unit: "days" },
          { tier: "lendario", amount: 365, unit: "days" },
        ],
      },
      {
        id: "presenca",
        rarity: "common",
        iconSymbol: "\u25cf",
        iconBg: "var(--paper-3)",
        iconColor: "var(--ink-3)",
        tiers: [
          { tier: "novato", amount: 15, unit: "days" },
          { tier: "cacador", amount: 60, unit: "days" },
          { tier: "veterano", amount: 150, unit: "days" },
          { tier: "mestre", amount: 365, unit: "days" },
          { tier: "lendario", amount: 730, unit: "days" },
        ],
      },
    ],
  },
  {
    id: "progress",
    entries: [
      {
        id: "ascensao",
        rarity: "rare",
        iconSymbol: "\u2191",
        iconBg: "var(--sage-light)",
        iconColor: "var(--sage)",
        tiers: [
          { tier: "novato", amount: 1, unit: "levels" },
          { tier: "cacador", amount: 2, unit: "levels" },
          { tier: "veterano", amount: 3, unit: "levels" },
          { tier: "mestre", amount: 5, unit: "levels" },
          { tier: "lendario", amount: 10, unit: "levels" },
        ],
      },
      {
        id: "a_grande_conta",
        rarity: "legendary",
        iconSymbol: "\u25a0",
        iconBg: "var(--sage-light)",
        iconColor: "var(--sage-dark)",
        tiers: [
          { tier: "novato", amount: 100_000_000, unit: "xp" },
          { tier: "cacador", amount: 1_000_000_000, unit: "xp" },
          { tier: "veterano", amount: 10_000_000_000, unit: "xp" },
          { tier: "mestre", amount: 50_000_000_000, unit: "xp" },
          { tier: "lendario", amount: 100_000_000_000, unit: "xp" },
        ],
      },
    ],
  },
  {
    id: "performance",
    entries: [
      {
        id: "predador",
        rarity: "epic",
        iconSymbol: "\u2605",
        iconBg: "var(--terra-light)",
        iconColor: "var(--terra)",
        tiers: [
          { tier: "novato", amount: 2, unit: "multiplier" },
          { tier: "cacador", amount: 4, unit: "multiplier" },
          { tier: "veterano", amount: 8, unit: "multiplier" },
          { tier: "mestre", amount: 15, unit: "multiplier" },
          { tier: "lendario", amount: 30, unit: "multiplier" },
        ],
      },
    ],
  },
];

const TIER_PILL_STYLE: Record<
  Exclude<BadgeTier, "none">,
  { bg: string; dot: string; text: string; border: string }
> = {
  novato: {
    bg: "var(--badge-bronze-bg)",
    dot: "var(--badge-bronze-color)",
    text: "var(--badge-bronze-color)",
    border: "var(--badge-bronze-border)",
  },
  cacador: {
    bg: "var(--badge-silver-bg)",
    dot: "var(--badge-silver-color)",
    text: "var(--badge-silver-color)",
    border: "var(--badge-silver-border)",
  },
  veterano: {
    bg: "var(--badge-gold-bg)",
    dot: "var(--badge-gold-color)",
    text: "var(--badge-gold-color)",
    border: "var(--badge-gold-border)",
  },
  mestre: {
    bg: "var(--badge-sapphire-bg)",
    dot: "var(--badge-sapphire-color)",
    text: "var(--badge-sapphire-color)",
    border: "var(--badge-sapphire-border)",
  },
  lendario: {
    bg: "var(--sage-light)",
    dot: "var(--sage)",
    text: "var(--sage-dark)",
    border: "rgba(74,103,65,0.22)",
  },
};

const TIER_CARD_STYLE: Record<
  Exclude<BadgeTier, "none">,
  { bg: string; label: string; value: string; border: string }
> = {
  novato: {
    bg: "var(--badge-bronze-bg)",
    label: "var(--badge-bronze-color)",
    value: "var(--badge-bronze-color)",
    border: "var(--badge-bronze-border)",
  },
  cacador: {
    bg: "var(--badge-silver-bg)",
    label: "var(--badge-silver-color)",
    value: "var(--badge-silver-color)",
    border: "var(--badge-silver-border)",
  },
  veterano: {
    bg: "var(--badge-gold-bg)",
    label: "var(--badge-gold-color)",
    value: "var(--badge-gold-color)",
    border: "var(--badge-gold-border)",
  },
  mestre: {
    bg: "var(--badge-sapphire-bg)",
    label: "var(--badge-sapphire-color)",
    value: "var(--badge-sapphire-color)",
    border: "var(--badge-sapphire-border)",
  },
  lendario: {
    bg: "var(--sage-light)",
    label: "var(--sage)",
    value: "var(--sage-dark)",
    border: "rgba(74,103,65,0.22)",
  },
};

/** Compact XP, e.g. 100000000 -> "100M". XP is a universal token in Tibia. */
function compactXp(amount: number): string {
  if (amount >= 1_000_000_000) {
    const value = amount / 1_000_000_000;
    return `${Number.isInteger(value) ? value : value.toFixed(1)}B`;
  }
  if (amount >= 1_000_000) return `${Math.round(amount / 1_000_000)}M`;
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}K`;
  return String(amount);
}

function AchievementsGuide() {
  const t = useTranslations("Badges");

  const formatThreshold = (tier: GuideTier) => {
    if (tier.unit === "xp") {
      return t("guide.units.xp", { value: compactXp(tier.amount) });
    }
    return t(`guide.units.${tier.unit}`, { count: tier.amount });
  };

  return (
    <div className="flex flex-col gap-0">
      {/* Tier legend */}
      <div
        style={{
          padding: "10px 0 14px",
          borderBottom: "0.5px solid rgba(22,18,14,0.10)",
          display: "flex",
          alignItems: "center",
          gap: 5,
          overflowX: "auto",
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "var(--ink-3)",
            marginRight: 8,
            flexShrink: 0,
          }}
        >
          {t("guide.tiersLegend")}
        </span>
        {GUIDE_TIER_ORDER.map((tierId, i) => {
          const tier = TIER_PILL_STYLE[tierId];
          return (
            <div
              key={tierId}
              style={{ display: "flex", alignItems: "center", gap: 3 }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "4px 10px",
                  borderRadius: 100,
                  background: tier.bg,
                  border: `0.5px solid ${tier.border}`,
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: "50%",
                    background: tier.dot,
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 11,
                    fontWeight: 500,
                    color: tier.text,
                    letterSpacing: "0.04em",
                  }}
                >
                  {t(`tier.${tierId}`)}
                </span>
              </div>
              {i < GUIDE_TIER_ORDER.length - 1 && (
                <span
                  style={{
                    color: "var(--ink-4)",
                    fontSize: 11,
                    padding: "0 1px",
                  }}
                >
                  →
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Achievement sections */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 24,
          paddingTop: 20,
        }}
      >
        {GUIDE_SECTIONS.map((section) => (
          <div
            key={section.id}
            style={{ display: "flex", flexDirection: "column", gap: 8 }}
          >
            {/* Section header */}
            <div
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                fontWeight: 500,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "var(--ink-3)",
                paddingBottom: 9,
                borderBottom: "0.5px solid rgba(22,18,14,0.10)",
              }}
            >
              {t(`guide.sections.${section.id}`)}
            </div>

            {/* Achievements */}
            {section.entries.map((entry) => {
              const rarityStyle = RARITY_BADGE_STYLE[entry.rarity];
              return (
                <div
                  key={entry.id}
                  style={{
                    background: "var(--paper-2)",
                    borderRadius: 10,
                    padding: "14px 16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 11,
                  }}
                >
                  {/* Header row */}
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 12 }}
                  >
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 8,
                        background: entry.iconBg,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        color: entry.iconColor,
                        fontSize: 15,
                        fontFamily: "var(--font-mono)",
                        lineHeight: 1,
                        fontWeight: 500,
                      }}
                    >
                      {entry.iconSymbol}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 500,
                          color: "var(--ink)",
                          letterSpacing: "-0.015em",
                        }}
                      >
                        {t(`${entry.id}.name`)}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--ink-3)",
                          marginTop: 3,
                          lineHeight: 1.5,
                        }}
                      >
                        {t(`${entry.id}.description`)}
                      </div>
                    </div>
                    <div
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 11,
                        fontWeight: 500,
                        letterSpacing: "0.1em",
                        textTransform: "uppercase",
                        padding: "3px 8px",
                        borderRadius: 5,
                        background: rarityStyle.bg,
                        color: rarityStyle.color,
                        flexShrink: 0,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {t(`rarity.${entry.rarity}`)}
                    </div>
                  </div>

                  {/* Tier threshold cards */}
                  <div style={{ display: "flex", gap: 5 }}>
                    {entry.tiers.map((tier) => {
                      const cs = TIER_CARD_STYLE[tier.tier];
                      return (
                        <div
                          key={tier.tier}
                          style={{
                            flex: 1,
                            padding: "8px 9px",
                            borderRadius: 7,
                            background: cs.bg,
                            border: `0.5px solid ${cs.border}`,
                          }}
                        >
                          <div
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: 11,
                              fontWeight: 500,
                              letterSpacing: "0.09em",
                              textTransform: "uppercase",
                              color: cs.label,
                              marginBottom: 4,
                            }}
                          >
                            {t(`tier.${tier.tier}`)}
                          </div>
                          <div
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: 12,
                              fontWeight: 500,
                              color: cs.value,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatThreshold(tier)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Badge chip ────────────────────────────────────────────────────────────────
function BadgeItem({ badge }: { badge: Badge }) {
  const t = useTranslations("Badges");
  const locale = useLocale();
  const name = t(`${badge.id}.name`);
  const tierStyle = TIER_STYLE[badge.tier];

  const formatValue = (val: number) => {
    if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`;
    if (val >= 1_000_000) return `${Math.round(val / 1_000_000)}M`;
    return val.toLocaleString(locale);
  };

  const description = badge.unlocked
    ? t(`${badge.id}.description`)
    : t(`${badge.id}.locked`, {
        current: formatValue(badge.current),
        threshold: formatValue(badge.threshold),
      });

  const tierText = t(`tier.${badge.tier}`);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="flex min-h-11 shrink-0 snap-start flex-col items-center gap-1.5 rounded-sm border px-3.5 py-2 transition-colors min-w-[90px]"
          style={{
            background: tierStyle.bg,
            borderColor: tierStyle.border,
          }}
        >
          <span
            className="font-mono text-[11px] tracking-[0.1em] uppercase font-medium"
            style={{ color: tierStyle.color }}
          >
            {badge.unlocked ? tierText : t("tier.none")}
          </span>
          <span
            className="text-[11px] font-medium text-center leading-tight"
            style={{ color: badge.unlocked ? "var(--ink)" : "var(--ink-3)" }}
          >
            {name}
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent className="p-3 max-w-100 bg-paper-2 border border-border rounded-md">
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center gap-4 text-xs">
            <span className="font-bold block text-ink">{name}</span>
            <span
              className="text-[11px] uppercase font-bold tracking-wider block"
              style={{
                color: RARITY_BADGE_STYLE[badge.rarity].color,
              }}
            >
              {t(`rarity.${badge.rarity}`)}
            </span>
          </div>

          {badge.unlocked && (
            <div className="text-[11px] text-muted-foreground font-semibold">
              {tierText}
            </div>
          )}

          <p className="text-xs mt-1 text-ink leading-normal">{description}</p>

          {(!badge.unlocked || badge.tier !== "lendario") && (
            <div className="mt-2.5 flex flex-col gap-1 w-full">
              <div className="flex justify-between text-[11px] text-ink-3">
                <span>{t("guide.progress")}</span>
                <span>{Math.round(badge.progress * 100)}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={Math.round(badge.progress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t("guide.progressLabel", { name })}
                className="h-1.5 w-full bg-paper-3 rounded-pill overflow-hidden border border-border"
              >
                <div
                  className={cn(
                    "h-full rounded-pill transition-all duration-500",
                    badge.tier === "none" ? "bg-ink-3" : "bg-sage",
                  )}
                  style={{ width: `${badge.progress * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

// ── Badges card ───────────────────────────────────────────────────────────────
export function Badges() {
  const { data } = useGetCharacterData();
  const t = useTranslations("CharacterPage");
  const tb = useTranslations("Badges");

  if (!data) return null;

  const badges = calculateBadges(data);
  const tierWeights: Record<BadgeTier, number> = {
    lendario: 5,
    mestre: 4,
    veterano: 3,
    cacador: 2,
    novato: 1,
    none: 0,
  };

  const sorted = [...badges].sort(
    (a, b) => tierWeights[b.tier] - tierWeights[a.tier],
  );

  return (
    <Card radius="md" padding="md">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-[15px] font-medium text-ink">
          {t("achievements")}
        </h2>

        <Dialog>
          <DialogTrigger asChild>
            <Button className="flex min-h-11 items-center gap-1.5 rounded-pill border border-border bg-transparent px-4 py-1.5 text-xs font-semibold text-ink-3 transition-all hover:bg-paper-3 hover:text-ink">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tb("guide.howTo")}</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-[17px] font-medium tracking-[-0.02em] text-ink">
                {tb("guide.title")}
              </DialogTitle>
              <p className="text-[13px] text-ink-3 mt-1 leading-relaxed">
                {tb("guide.subtitle")}
              </p>
            </DialogHeader>
            <AchievementsGuide />
          </DialogContent>
        </Dialog>
      </div>

      <TooltipProvider>
        <div className="flex flex-wrap gap-2">
          {sorted.map((badge) => (
            <BadgeItem key={badge.id} badge={badge} />
          ))}
        </div>
      </TooltipProvider>
    </Card>
  );
}
