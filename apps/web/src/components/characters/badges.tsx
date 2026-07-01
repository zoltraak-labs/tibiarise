"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@tibiarise/ui";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@tibiarise/ui";
import { cn } from "@/lib/utils";
import { useGetCharacterData } from "@/queries/character-data.queries";
import {
  Badge,
  BadgeId,
  BadgeRarity,
  BadgeTier,
  calculateBadges,
} from "@/utils/calculate-badges";
import { Info } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Card } from "@tibiarise/ui";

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
  rare: { bg: "var(--badge-sapphire-bg)", color: "var(--badge-sapphire-color)" },
  epic: { bg: "var(--sage-light)", color: "var(--sage-dark)" },
  legendary: { bg: "var(--ink)", color: "var(--paper)" },
};

// ── Guide data ────────────────────────────────────────────────────────────────
type GuideTier = {
  label: string;
  value: string;
};

type GuideEntry = {
  id: string;
  rarity: BadgeRarity;
  iconSymbol: string;
  iconBg: string;
  iconColor: string;
  tiers: GuideTier[];
};

type GuideSection = {
  label: string;
  entries: GuideEntry[];
};

const GUIDE_SECTIONS: GuideSection[] = [
  {
    label: "Consistência",
    entries: [
      {
        id: "sem_intervalo",
        rarity: "epic",
        iconSymbol: "▲",
        iconBg: "var(--terra-light)",
        iconColor: "var(--terra)",
        tiers: [
          { label: "Novato", value: "7 dias" },
          { label: "Caçador", value: "30 dias" },
          { label: "Veterano", value: "90 dias" },
          { label: "Mestre", value: "180 dias" },
          { label: "Lendário", value: "365 dias" },
        ],
      },
      {
        id: "presenca",
        rarity: "common",
        iconSymbol: "●",
        iconBg: "var(--paper-3)",
        iconColor: "var(--ink-3)",
        tiers: [
          { label: "Novato", value: "15 dias" },
          { label: "Caçador", value: "60 dias" },
          { label: "Veterano", value: "150 dias" },
          { label: "Mestre", value: "365 dias" },
          { label: "Lendário", value: "730 dias" },
        ],
      },
    ],
  },
  {
    label: "Evolução",
    entries: [
      {
        id: "ascensao",
        rarity: "rare",
        iconSymbol: "↑",
        iconBg: "var(--sage-light)",
        iconColor: "var(--sage)",
        tiers: [
          { label: "Novato", value: "1 lv" },
          { label: "Caçador", value: "2 lvs" },
          { label: "Veterano", value: "3 lvs" },
          { label: "Mestre", value: "5 lvs" },
          { label: "Lendário", value: "10 lvs" },
        ],
      },
      {
        id: "a_grande_conta",
        rarity: "legendary",
        iconSymbol: "■",
        iconBg: "var(--sage-light)",
        iconColor: "var(--sage-dark)",
        tiers: [
          { label: "Novato", value: "100M XP" },
          { label: "Caçador", value: "1B XP" },
          { label: "Veterano", value: "10B XP" },
          { label: "Mestre", value: "50B XP" },
          { label: "Lendário", value: "100B XP" },
        ],
      },
    ],
  },
  {
    label: "Performance",
    entries: [
      {
        id: "predador",
        rarity: "epic",
        iconSymbol: "★",
        iconBg: "var(--terra-light)",
        iconColor: "var(--terra)",
        tiers: [
          { label: "Novato", value: "2× média" },
          { label: "Caçador", value: "4× média" },
          { label: "Veterano", value: "8× média" },
          { label: "Mestre", value: "15× média" },
          { label: "Lendário", value: "30× média" },
        ],
      },
      {
        id: "elite",
        rarity: "legendary",
        iconSymbol: "◎",
        iconBg: "var(--paper-3)",
        iconColor: "var(--ink-2)",
        tiers: [
          { label: "Novato", value: "500K/h" },
          { label: "Caçador", value: "1M/h" },
          { label: "Veterano", value: "2M/h" },
          { label: "Mestre", value: "5M/h" },
          { label: "Lendário", value: "10M/h" },
        ],
      },
    ],
  },
  {
    label: "Economia",
    entries: [
      {
        id: "cacador_de_ouro",
        rarity: "rare",
        iconSymbol: "◆",
        iconBg: "var(--badge-gold-bg)",
        iconColor: "var(--badge-gold-color)",
        tiers: [
          { label: "Novato", value: "1M gp" },
          { label: "Caçador", value: "10M gp" },
          { label: "Veterano", value: "100M gp" },
          { label: "Mestre", value: "1B gp" },
          { label: "Lendário", value: "10B gp" },
        ],
      },
    ],
  },
  {
    label: "Social",
    entries: [
      {
        id: "forca_do_grupo",
        rarity: "common",
        iconSymbol: "◉",
        iconBg: "var(--badge-sapphire-bg)",
        iconColor: "var(--badge-sapphire-color)",
        tiers: [
          { label: "Novato", value: "5" },
          { label: "Caçador", value: "25" },
          { label: "Veterano", value: "75" },
          { label: "Mestre", value: "200" },
          { label: "Lendário", value: "500" },
        ],
      },
    ],
  },
];

const TIER_PILL_STYLE = [
  {
    label: "Novato",
    bg: "var(--badge-bronze-bg)",
    dot: "var(--badge-bronze-color)",
    text: "var(--badge-bronze-color)",
    border: "var(--badge-bronze-border)",
  },
  {
    label: "Caçador",
    bg: "var(--badge-silver-bg)",
    dot: "var(--badge-silver-color)",
    text: "var(--badge-silver-color)",
    border: "var(--badge-silver-border)",
  },
  {
    label: "Veterano",
    bg: "var(--badge-gold-bg)",
    dot: "var(--badge-gold-color)",
    text: "var(--badge-gold-color)",
    border: "var(--badge-gold-border)",
  },
  {
    label: "Mestre",
    bg: "var(--badge-sapphire-bg)",
    dot: "var(--badge-sapphire-color)",
    text: "var(--badge-sapphire-color)",
    border: "var(--badge-sapphire-border)",
  },
  {
    label: "Lendário",
    bg: "var(--sage-light)",
    dot: "var(--sage)",
    text: "var(--sage-dark)",
    border: "rgba(74,103,65,0.22)",
  },
];

const TIER_CARD_STYLE = [
  {
    bg: "var(--badge-bronze-bg)",
    label: "var(--badge-bronze-color)",
    value: "var(--badge-bronze-color)",
    border: "var(--badge-bronze-border)",
  },
  {
    bg: "var(--badge-silver-bg)",
    label: "var(--badge-silver-color)",
    value: "var(--badge-silver-color)",
    border: "var(--badge-silver-border)",
  },
  {
    bg: "var(--badge-gold-bg)",
    label: "var(--badge-gold-color)",
    value: "var(--badge-gold-color)",
    border: "var(--badge-gold-border)",
  },
  {
    bg: "var(--badge-sapphire-bg)",
    label: "var(--badge-sapphire-color)",
    value: "var(--badge-sapphire-color)",
    border: "var(--badge-sapphire-border)",
  },
  {
    bg: "var(--sage-light)",
    label: "var(--sage)",
    value: "var(--sage-dark)",
    border: "rgba(74,103,65,0.22)",
  },
];

const GUIDE_NAMES: Record<string, string> = {
  sem_intervalo: "Sem Intervalo",
  presenca: "Presença",
  ascensao: "Ascensão",
  a_grande_conta: "A Grande Conta",
  predador: "Predador",
  elite: "Elite",
  cacador_de_ouro: "Caçador de Ouro",
  forca_do_grupo: "Força do Grupo",
};

const GUIDE_DESCRIPTIONS: Record<string, string> = {
  sem_intervalo: "Dias consecutivos com XP registrado.",
  presenca: "Dias totais com atividade registrada no TibiaRise.",
  ascensao: "Levels conquistados nos últimos 7 dias.",
  a_grande_conta: "XP total acumulado nos seus registros.",
  predador: "Melhor dia de XP em relação à média do mês.",
  elite: "XP/hora médio nas últimas 10 sessões registradas.",
  cacador_de_ouro: "Profit líquido total registrado no Profit Manager.",
  forca_do_grupo: "Sessões de party registradas no Party Tracker.",
};

const RARITY_LABEL: Record<BadgeRarity, string> = {
  common: "COMUM",
  rare: "RARO",
  epic: "ÉPICO",
  legendary: "LENDÁRIO",
};

// ── Guide modal ───────────────────────────────────────────────────────────────
function AchievementsGuide() {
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
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "var(--ink-3)",
            marginRight: 8,
            flexShrink: 0,
          }}
        >
          Tiers
        </span>
        {TIER_PILL_STYLE.map((tier, i) => (
          <div
            key={tier.label}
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
                  fontSize: 10,
                  fontWeight: 500,
                  color: tier.text,
                  letterSpacing: "0.04em",
                }}
              >
                {tier.label}
              </span>
            </div>
            {i < TIER_PILL_STYLE.length - 1 && (
              <span
                style={{
                  color: "var(--ink-4)",
                  fontSize: 10,
                  padding: "0 1px",
                }}
              >
                →
              </span>
            )}
          </div>
        ))}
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
            key={section.label}
            style={{ display: "flex", flexDirection: "column", gap: 8 }}
          >
            {/* Section header */}
            <div
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 10,
                fontWeight: 500,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "var(--ink-3)",
                paddingBottom: 9,
                borderBottom: "0.5px solid rgba(22,18,14,0.10)",
              }}
            >
              {section.label}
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
                        {GUIDE_NAMES[entry.id]}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--ink-3)",
                          marginTop: 3,
                          lineHeight: 1.5,
                        }}
                      >
                        {GUIDE_DESCRIPTIONS[entry.id]}
                      </div>
                    </div>
                    <div
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 9,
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
                      {RARITY_LABEL[entry.rarity]}
                    </div>
                  </div>

                  {/* Tier threshold cards */}
                  <div style={{ display: "flex", gap: 5 }}>
                    {entry.tiers.map((tier, i) => {
                      const cs = TIER_CARD_STYLE[i];
                      return (
                        <div
                          key={tier.label}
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
                              fontSize: 8,
                              fontWeight: 500,
                              letterSpacing: "0.09em",
                              textTransform: "uppercase",
                              color: cs.label,
                              marginBottom: 4,
                            }}
                          >
                            {tier.label}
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
                            {tier.value}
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
        <div
          className="flex flex-col items-center gap-1.5 py-2 px-3.5 rounded-sm cursor-default select-none shrink-0 snap-start transition-colors min-w-[90px] border"
          style={{
            background: tierStyle.bg,
            borderColor: tierStyle.border,
          }}
        >
          <div
            className="font-mono text-[9px] tracking-[0.1em] uppercase font-medium"
            style={{ color: tierStyle.color }}
          >
            {badge.unlocked ? tierText : t("tier.none")}
          </div>
          <div
            className="text-[11px] font-medium text-center leading-tight"
            style={{ color: badge.unlocked ? "var(--ink)" : "var(--ink-3)" }}
          >
            {name}
          </div>
        </div>
      </TooltipTrigger>
      <TooltipContent className="p-3 max-w-100 bg-paper-2 border border-border rounded-md">
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center gap-4 text-xs">
            <span className="font-bold block text-ink">{name}</span>
            <span
              className="text-[10px] uppercase font-bold tracking-wider block"
              style={{
                color: RARITY_BADGE_STYLE[badge.rarity].color,
              }}
            >
              {RARITY_LABEL[badge.rarity]}
            </span>
          </div>

          {badge.unlocked && (
            <div className="text-[10px] text-muted-foreground font-semibold">
              {tierText}
            </div>
          )}

          <p className="text-xs mt-1 text-ink leading-normal">{description}</p>

          {(!badge.unlocked || badge.tier !== "lendario") && (
            <div className="mt-2.5 flex flex-col gap-1 w-full">
              <div className="flex justify-between text-[10px] text-ink-3">
                <span>Progresso</span>
                <span>{Math.round(badge.progress * 100)}%</span>
              </div>
              <div className="h-1.5 w-full bg-paper-3 rounded-pill overflow-hidden border border-border">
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
        <div className="text-[15px] font-medium text-ink">
          {t("achievements")}
        </div>

        <Dialog>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-1.5 text-xs font-semibold text-ink-3 hover:text-ink hover:bg-paper-3 py-1.5 px-3 rounded-pill border border-border transition-all cursor-pointer bg-transparent">
              <Info className="h-3.5 w-3.5" />
              <span>Como Obter?</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-paper-2 border border-border rounded-md">
            <DialogHeader>
              <DialogTitle className="text-[17px] font-medium tracking-[-0.02em] text-ink">
                Guia de Conquistas
              </DialogTitle>
              <p className="text-[13px] text-ink-3 mt-1 leading-relaxed">
                Alcance cada tier para desbloquear molduras de perfil
                exclusivas.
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
