"use client";

import {
  CalendarCheckIcon,
  CoinsIcon,
  CrosshairIcon,
  FlameIcon,
  type Icon,
  InfoIcon as Info,
  TrendUpIcon,
} from "@phosphor-icons/react";
import {
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useProgressionMetrics } from "@/queries/character-data.queries";
import {
  type Badge,
  type BadgeId,
  type BadgeRarity,
  type BadgeTier,
  calculateBadges,
} from "@/utils/calculate-badges";
import { useCompactNumber } from "@/utils/use-localized-number";

/** One drawn icon per achievement, replacing the ▲ ● ↑ ■ ★ glyph set. */
const BADGE_ICON: Record<BadgeId, Icon> = {
  sem_intervalo: FlameIcon,
  presenca: CalendarCheckIcon,
  ascensao: TrendUpIcon,
  a_grande_conta: CoinsIcon,
  predador: CrosshairIcon,
};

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

function AchievementsGuide() {
  const t = useTranslations("Badges");
  const fmtCompact = useCompactNumber();

  const formatThreshold = (tier: GuideTier) => {
    if (tier.unit === "xp") {
      return t("guide.units.xp", { value: fmtCompact(tier.amount) });
    }
    return t(`guide.units.${tier.unit}`, { count: tier.amount });
  };

  return (
    <div className="flex flex-col">
      {/* Tier legend. This block used to be ~90 lines of inline style objects
          with `0.5px` borders and a hardcoded light-mode ink at 10% alpha that
          never flipped in dark mode. Borders are the system's only depth cue,
          so a half-pixel one is a different system. */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pt-2.5 pb-3.5">
        <span className="mr-2 shrink-0 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-ink-3">
          {t("guide.tiersLegend")}
        </span>
        {GUIDE_TIER_ORDER.map((tierId, index) => {
          const tier = TIER_PILL_STYLE[tierId];
          return (
            <div key={tierId} className="flex items-center gap-1">
              <div
                className="flex shrink-0 items-center gap-1.5 rounded-pill border px-2.5 py-1"
                style={{ background: tier.bg, borderColor: tier.border }}
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-pill"
                  style={{ background: tier.dot }}
                />
                <span
                  className="font-mono text-[11px] font-medium tracking-[0.04em]"
                  style={{ color: tier.text }}
                >
                  {t(`tier.${tierId}`)}
                </span>
              </div>
              {index < GUIDE_TIER_ORDER.length - 1 && (
                <span
                  aria-hidden="true"
                  className="px-px text-[11px] text-ink-4"
                >
                  →
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Achievement sections */}
      <div className="flex flex-col gap-6 pt-5">
        {GUIDE_SECTIONS.map((section) => (
          <div key={section.id} className="flex flex-col gap-2">
            <h3 className="border-b border-border pb-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
              {t(`guide.sections.${section.id}`)}
            </h3>

            {section.entries.map((entry) => {
              const rarityStyle = RARITY_BADGE_STYLE[entry.rarity];
              const EntryIcon = BADGE_ICON[entry.id];
              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 rounded-md bg-paper-2 px-4 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-sm"
                      style={{
                        background: entry.iconBg,
                        color: entry.iconColor,
                      }}
                    >
                      <EntryIcon size={17} aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-medium tracking-[-0.015em] text-ink">
                        {t(`${entry.id}.name`)}
                      </div>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-ink-3">
                        {t(`${entry.id}.description`)}
                      </p>
                    </div>
                    <span
                      className="shrink-0 whitespace-nowrap rounded-sm px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.1em]"
                      style={{
                        background: rarityStyle.bg,
                        color: rarityStyle.color,
                      }}
                    >
                      {t(`rarity.${entry.rarity}`)}
                    </span>
                  </div>

                  {/* Tier thresholds */}
                  <div className="flex flex-wrap gap-1.5">
                    {entry.tiers.map((tier) => {
                      const cs = TIER_CARD_STYLE[tier.tier];
                      return (
                        <div
                          key={tier.tier}
                          className="min-w-[5.5rem] flex-1 rounded-sm border px-2.5 py-2"
                          style={{ background: cs.bg, borderColor: cs.border }}
                        >
                          <div
                            className="mb-1 font-mono text-[11px] font-medium uppercase tracking-[0.09em]"
                            style={{ color: cs.label }}
                          >
                            {t(`tier.${tier.tier}`)}
                          </div>
                          <div
                            className="whitespace-nowrap font-mono text-[12px] font-medium"
                            style={{ color: cs.value }}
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
  const fmtCompact = useCompactNumber();
  const name = t(`${badge.id}.name`);
  const tierStyle = TIER_STYLE[badge.tier];
  const BadgeIcon = BADGE_ICON[badge.id];

  const description = badge.insufficientData
    ? t(`${badge.id}.insufficient`)
    : badge.unlocked
      ? t(`${badge.id}.description`)
      : t(`${badge.id}.locked`, {
          current: fmtCompact(badge.current),
          threshold: fmtCompact(badge.threshold),
        });

  const tierText = badge.insufficientData
    ? t("tier.unmeasured")
    : badge.unlocked
      ? t(`tier.${badge.tier}`)
      : t("tier.none");

  // Progress is only meaningful once the badge is measurable at all. A bar for
  // an unmeasured badge implies a number the data cannot support.
  const showProgress = !badge.insufficientData && badge.tier !== "lendario";

  return (
    <Popover>
      {/* This was a hover Tooltip, so the badge's entire meaning — what it is,
          which tier, how far along — was unreachable on touch, and Enter on the
          focused chip did nothing. */}
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex min-h-11 min-w-[90px] shrink-0 snap-start flex-col items-center gap-1.5 rounded-sm border px-3.5 py-2 transition-colors hover:brightness-110"
          style={{
            background: tierStyle.bg,
            borderColor: tierStyle.border,
          }}
        >
          <span className="flex items-center gap-1.5">
            <BadgeIcon
              size={12}
              aria-hidden="true"
              style={{ color: tierStyle.color }}
            />
            <span
              className={`font-mono text-[11px] font-medium uppercase tracking-[0.1em] ${
                badge.unlocked ? "" : "text-ink-4"
              }`}
              // Earned tiers carry their tier colour; unearned ones use the
              // faintest ink. This used to be inverted — `ink-3` on a locked
              // chip rendered brighter than the silver of an earned one.
              style={badge.unlocked ? { color: tierStyle.color } : undefined}
            >
              {tierText}
            </span>
          </span>
          <span
            className={`text-center text-[11px] font-medium leading-tight ${
              badge.unlocked ? "text-ink" : "text-ink-3"
            }`}
          >
            {name}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(20rem,calc(100vw-2rem))] rounded-md border border-border bg-paper-2 p-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[13px] font-medium text-ink">{name}</span>
            <span
              className="font-mono text-[11px] font-medium uppercase tracking-[0.08em]"
              style={{ color: RARITY_BADGE_STYLE[badge.rarity].color }}
            >
              {t(`rarity.${badge.rarity}`)}
            </span>
          </div>

          {badge.unlocked && (
            <div className="font-mono text-[11px] text-ink-3">{tierText}</div>
          )}

          <p className="mt-1 text-[12px] leading-relaxed text-ink-2">
            {description}
          </p>

          {showProgress && (
            <div className="mt-2.5 flex w-full flex-col gap-1">
              <div className="flex justify-between font-mono text-[11px] text-ink-3">
                <span>{t("guide.progress")}</span>
                <span>{Math.round(badge.progress * 100)}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={Math.round(badge.progress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t("guide.progressLabel", { name })}
                className="h-1.5 w-full overflow-hidden rounded-pill border border-border bg-paper-3"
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
      </PopoverContent>
    </Popover>
  );
}

// ── Badges card ───────────────────────────────────────────────────────────────
export function Badges() {
  const { metrics } = useProgressionMetrics();
  const t = useTranslations("CharacterPage");
  const tb = useTranslations("Badges");

  if (!metrics) return null;

  // Derived from ProgressionMetrics rather than from the raw table. The old
  // path divided by row count and awarded LEGENDARY "Predator" to a character
  // with one active day in thirty.
  const badges = calculateBadges(metrics);
  const tierWeights: Record<BadgeTier, number> = {
    lendario: 5,
    mestre: 4,
    veterano: 3,
    cacador: 2,
    novato: 1,
    none: 0,
  };

  // Unmeasurable badges sort last: an unearned tier is still a statement about
  // the character, an unmeasured one is a statement about our coverage.
  const sorted = [...badges].sort((a, b) => {
    if (a.insufficientData !== b.insufficientData)
      return a.insufficientData ? 1 : -1;
    return tierWeights[b.tier] - tierWeights[a.tier];
  });

  return (
    <Card radius="md" padding="md">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-medium text-ink">
          {t("achievements")}
        </h2>

        <Dialog>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              className="flex min-h-11 items-center gap-1.5 rounded-pill px-4 text-xs font-medium"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tb("guide.howTo")}</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-[17px] font-medium tracking-[-0.02em] text-ink">
                {tb("guide.title")}
              </DialogTitle>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-3">
                {tb("guide.subtitle")}
              </p>
            </DialogHeader>
            <AchievementsGuide />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-wrap gap-2">
        {sorted.map((badge) => (
          <BadgeItem key={badge.id} badge={badge} />
        ))}
      </div>
    </Card>
  );
}
