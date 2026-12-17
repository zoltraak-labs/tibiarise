import type { StoryCard } from "@/domains/retrospectibia";
import {
  type AppLocale,
  calendarDay,
  formatCompact,
  formatDate,
  formatGoldKk,
  formatNumber,
  INTL_LOCALE,
} from "@/lib/format";

/** next-intl's `t`, from a client hook or from getTranslations on the server. */
type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/** Where the profile keeps badge and tier names. The story reads the same ones. */
export const BADGE_NAMES = "CharacterPage.header.badges";
export const TIER_NAMES = "CharacterPage.header.tiers";

export interface CardCopy {
  kicker: string;
  /** Sets the scene before the figure. */
  lead?: string;
  figure: string;
  lines: string[];
  /** Numeric cards count up to the figure. */
  count?: { value: number; format: (value: number) => string };
  /** Shown as tiles in place of the lines. */
  stats?: { value: string; label: string }[];
}

export function asLocale(locale: string): AppLocale {
  if (locale === "pt" || locale === "es" || locale === "pl") return locale;
  return "en";
}

function listOf(names: string[], locale: AppLocale) {
  return new Intl.ListFormat(INTL_LOCALE[locale], {
    style: "long",
    type: "conjunction",
  }).format(names);
}

const capitalize = (text: string, locale: AppLocale) =>
  text.charAt(0).toLocaleUpperCase(INTL_LOCALE[locale]) + text.slice(1);

/** The words of one card. The share images read the same copy. */
export function renderCard(
  card: StoryCard,
  ctx: {
    t: Translate;
    locale: AppLocale;
    name: string;
    world: string;
    badgeName: (id: string) => string;
    tierName: (tier: string) => string;
  },
): CardCopy {
  const { t, locale, name, world, badgeName, tierName } = ctx;
  const day = (value: string) =>
    formatDate(calendarDay(value), locale, { day: "numeric", month: "long" });
  const monthName = (month: number) =>
    capitalize(
      formatDate(new Date(Date.UTC(2026, month, 15, 12)), locale, {
        month: "long",
      }),
      locale,
    );
  const stat = (key: string, value: string) => [
    { value, label: t(`cards.summary.labels.${key}`) },
  ];

  switch (card.id) {
    case "intro":
      return {
        kicker: t("cards.intro.kicker"),
        lead: t("cards.intro.lead"),
        figure: card.name,
        lines: [
          card.vocation
            ? t("cards.intro.line", {
                vocation: card.vocation,
                world: card.world,
                level: formatNumber(card.level, locale),
              })
            : t("cards.intro.lineNoVocation", {
                world: card.world,
                level: formatNumber(card.level, locale),
              }),
        ],
      };
    case "tracking":
      return {
        kicker: t("cards.tracking.kicker"),
        lead: t("cards.tracking.lead"),
        figure: day(card.since),
        lines: [t("cards.tracking.line", { name })],
      };
    case "xp":
      return {
        kicker: t("cards.xp.kicker"),
        lead: t(card.total > 0 ? "cards.xp.lead" : "cards.xp.leadLoss"),
        figure: formatCompact(card.total, locale),
        count: {
          value: card.total,
          format: (n) => formatCompact(n, locale),
        },
        lines: [
          t("cards.xp.line"),
          ...(card.equivalentLevel >= 8
            ? [
                t("cards.xp.equivalent", {
                  level: formatNumber(card.equivalentLevel, locale),
                }),
              ]
            : []),
        ],
      };
    case "months":
      return {
        kicker: t("cards.months.kicker"),
        lead: t("cards.months.lead"),
        figure: monthName(card.best),
        lines: [t("cards.months.line", { xp: formatCompact(card.xp, locale) })],
      };
    case "best-day":
      return {
        kicker: t("cards.bestDay.kicker"),
        lead: t("cards.bestDay.lead"),
        figure: formatCompact(card.xp, locale),
        count: { value: card.xp, format: (n) => formatCompact(n, locale) },
        lines: [
          t("cards.bestDay.line", { day: day(card.day) }),
          ...(card.times !== null && card.times >= 1.5
            ? [
                t("cards.bestDay.times", {
                  times: formatNumber(Math.round(card.times), locale),
                }),
              ]
            : []),
        ],
      };
    case "levels":
      return {
        kicker: t("cards.levels.kicker"),
        lead: t("cards.levels.lead"),
        figure: t("cards.levels.figure", {
          gained: formatNumber(card.gained, locale),
        }),
        count: {
          value: card.gained,
          format: (n) =>
            t("cards.levels.figure", { gained: formatNumber(n, locale) }),
        },
        lines: [
          t("cards.levels.line", {
            from: formatNumber(card.from, locale),
            to: formatNumber(card.to, locale),
          }),
        ],
      };
    case "rank": {
      const { place, total } = card.world;
      return {
        kicker: t("cards.rank.kicker"),
        lead: t("cards.rank.lead", { name }),
        figure:
          place <= 100
            ? t("cards.rank.figure", { place })
            : t("cards.rank.figureTop", {
                percent: Math.ceil((place / total) * 100),
              }),
        lines: [
          t("cards.rank.line", { total: formatNumber(total, locale), world }),
          ...(card.vocation
            ? [
                t("cards.rank.vocation", {
                  family: card.vocation.family,
                  place: formatNumber(card.vocation.place, locale),
                  total: formatNumber(card.vocation.total, locale),
                }),
              ]
            : []),
        ],
      };
    }
    case "active-days":
      return {
        kicker: t("cards.activeDays.kicker"),
        lead: t("cards.activeDays.lead"),
        figure: formatNumber(card.count, locale),
        count: { value: card.count, format: (n) => formatNumber(n, locale) },
        lines: [
          t("cards.activeDays.line", { count: card.count }),
          ...(card.weekday !== null
            ? [
                t("cards.activeDays.weekday", {
                  // 4 January 2026 is a Sunday.
                  weekday: formatDate(
                    new Date(Date.UTC(2026, 0, 4 + card.weekday, 12)),
                    locale,
                    { weekday: "long" },
                  ),
                }),
              ]
            : []),
        ],
      };
    case "streak":
      return {
        kicker: t("cards.streak.kicker"),
        lead: t("cards.streak.lead"),
        figure: formatNumber(card.days, locale),
        count: { value: card.days, format: (n) => formatNumber(n, locale) },
        lines: [
          card.ongoing
            ? t("cards.streak.ongoing")
            : t("cards.streak.line", { day: day(card.end) }),
          ...(card.startedBefore ? [t("cards.streak.before")] : []),
        ],
      };
    case "bosses":
      return {
        kicker: t("cards.bosses.kicker"),
        lead: t("cards.bosses.lead"),
        figure: formatNumber(card.count, locale),
        count: { value: card.count, format: (n) => formatNumber(n, locale) },
        lines: [
          t("cards.bosses.line", { count: card.count }),
          ...(card.topName
            ? [
                t("cards.bosses.top", {
                  name: card.topName,
                  count: card.topCount,
                }),
              ]
            : []),
        ],
      };
    case "achievement-events":
      return {
        kicker: t("cards.achievements.kicker"),
        lead: t("cards.achievements.lead"),
        figure: formatNumber(card.count, locale),
        lines: [
          t("cards.achievements.line", { count: card.count }),
          ...(card.names.length
            ? [
                t("cards.achievements.names", {
                  names: listOf(card.names, locale),
                }),
              ]
            : []),
        ],
      };
    case "finds":
      return {
        kicker: t("cards.finds.kicker"),
        lead: t("cards.finds.lead"),
        figure: t("cards.finds.figure"),
        lines: [],
        stats: (
          [
            "bestiaryCompleted",
            "bestiaryUnlocked",
            "skills",
            "treasures",
          ] as const
        )
          .filter((key) => card[key] > 0)
          .map((key) => ({
            value: formatNumber(card[key], locale),
            label: t(`cards.finds.${key}`),
          })),
      };
    case "level-ups":
      return {
        kicker: t("cards.levelUps.kicker"),
        lead: t("cards.levelUps.lead"),
        figure: formatNumber(card.count, locale),
        count: { value: card.count, format: (n) => formatNumber(n, locale) },
        lines: [t("cards.levelUps.line", { count: card.count })],
      };
    case "deaths":
      return {
        kicker: t("cards.deaths.kicker"),
        lead: t("cards.deaths.lead"),
        figure: formatNumber(card.pve + card.pvp, locale),
        lines: [t("cards.deaths.line", { pve: card.pve, pvp: card.pvp })],
      };
    case "hunts": {
      const time =
        card.minutes >= 60
          ? t("cards.hunts.hours", {
              value: new Intl.NumberFormat(INTL_LOCALE[locale], {
                maximumFractionDigits: 1,
              }).format(card.minutes / 60),
            })
          : t("cards.hunts.minutes", {
              value: formatNumber(card.minutes, locale),
            });
      const countLine =
        card.minutes > 0
          ? t("cards.hunts.lineWithTime", { count: card.count, time })
          : t("cards.hunts.line", { count: card.count });
      return {
        kicker: t("cards.hunts.kicker"),
        lead: t("cards.hunts.lead"),
        figure: formatNumber(card.count, locale),
        count: { value: card.count, format: (n) => formatNumber(n, locale) },
        lines: [
          countLine,
          ...(card.favorite
            ? [t("cards.hunts.favorite", { name: card.favorite })]
            : []),
          ...(card.soloCount > 0
            ? [t("cards.hunts.solo", { count: card.soloCount })]
            : []),
          ...(card.privateCount > 0
            ? [t("cards.hunts.private", { count: card.privateCount })]
            : []),
        ],
      };
    }
    case "profit":
      return {
        kicker: t("cards.profit.kicker"),
        lead: t(card.net >= 0 ? "cards.profit.lead" : "cards.profit.leadLoss"),
        figure: formatGoldKk(card.net, locale),
        count: { value: card.net, format: (n) => formatGoldKk(n, locale) },
        lines: [
          card.hunts > 0
            ? t("cards.profit.line", { hunts: card.hunts })
            : t("cards.profit.dropsOnly"),
          ...(card.best
            ? [
                t("cards.profit.best", {
                  name: card.best.name,
                  net: formatGoldKk(card.best.net, locale),
                }),
              ]
            : []),
          ...(card.xp !== null
            ? [t("cards.profit.xp", { xp: formatCompact(card.xp, locale) })]
            : []),
        ],
      };
    case "badges": {
      const named = card.items
        .map((item) =>
          t("cards.badges.item", {
            name: badgeName(item.badgeId),
            tier: tierName(item.tier),
          }),
        )
        .filter(Boolean);
      return {
        kicker: t("cards.badges.kicker"),
        lead: t("cards.badges.lead"),
        figure: formatNumber(card.count, locale),
        lines: [
          t("cards.badges.line", { count: card.count }),
          ...(named.length
            ? [t("cards.badges.names", { names: listOf(named, locale) })]
            : []),
        ],
      };
    }
    case "persona":
      return {
        kicker: t("cards.persona.kicker"),
        lead: t("cards.persona.lead", { name }),
        figure: t(`cards.persona.names.${card.type}`),
        lines: [
          t(`cards.persona.reasons.${card.type}`, {
            value: formatNumber(card.value, locale),
          }),
        ],
      };
    case "summary":
      return {
        kicker: t("cards.summary.kicker"),
        figure: name,
        lines: card.persona ? [t(`cards.persona.names.${card.persona}`)] : [],
        stats: card.highlights.flatMap((highlight) => {
          switch (highlight.id) {
            case "xp":
              return stat("xp", formatCompact(highlight.total, locale));
            case "levels":
              return stat(
                "levels",
                `+${formatNumber(highlight.gained, locale)}`,
              );
            case "active-days":
              return stat("activeDays", formatNumber(highlight.count, locale));
            case "rank":
              return [
                {
                  value: `#${formatNumber(highlight.place, locale)}`,
                  label: t("cards.summary.rank", { world }),
                },
              ];
            case "streak":
              return stat("streak", formatNumber(highlight.days, locale));
            case "bosses":
              return stat("bosses", formatNumber(highlight.count, locale));
            case "hunts":
              return stat("hunts", formatNumber(highlight.count, locale));
            case "profit":
              return stat("profit", formatGoldKk(highlight.net, locale));
            case "badges":
              return stat("badges", formatNumber(highlight.count, locale));
            default:
              return [];
          }
        }),
      };
  }
}
