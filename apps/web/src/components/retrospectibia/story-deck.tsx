"use client";

import { Button } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { type MouseEvent, useEffect, useId, useRef, useState } from "react";
import type { StoryCard } from "@/domains/retrospectibia";
import { Link } from "@/i18n/routing";
import {
  type AppLocale,
  calendarDay,
  formatCompact,
  formatDate,
  formatGoldKk,
  formatNumber,
  INTL_LOCALE,
} from "@/lib/format";

function asLocale(locale: string): AppLocale {
  if (locale === "pt" || locale === "es" || locale === "pl") return locale;
  return "en";
}

function listOf(names: string[], locale: AppLocale) {
  return new Intl.ListFormat(INTL_LOCALE[locale], {
    style: "long",
    type: "conjunction",
  }).format(names);
}

/**
 * Full-screen story. Click the left edge or press Left to go back, the rest
 * of the card or Right to go forward. Buttons stay available for the keyboard.
 */
export function StoryDeck({
  cards,
  characterName,
  onClose,
}: {
  cards: StoryCard[];
  characterName: string;
  onClose: () => void;
}) {
  const t = useTranslations("Retrospectibia");
  const badges = useTranslations("CharacterPage.achievements.badges");
  const tiers = useTranslations("CharacterPage.achievements.tiers");
  const locale = asLocale(useLocale());
  const [index, setIndex] = useState(0);
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  const card = cards[Math.min(index, cards.length - 1)];
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const onCancel = (event: Event) => {
      event.preventDefault();
      onCloseRef.current();
    };
    dialog.addEventListener("cancel", onCancel);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        Boolean(target.closest("button, a, input, textarea"));
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((current) => Math.max(0, current - 1));
        return;
      }
      if (
        event.key === "ArrowRight" ||
        ((event.key === " " || event.key === "Enter") && !typing)
      ) {
        event.preventDefault();
        setIndex((current) => Math.min(cards.length - 1, current + 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cards.length]);

  if (!card) return null;

  const go = (next: number) => {
    setIndex(Math.max(0, Math.min(cards.length - 1, next)));
  };

  const onSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.closest("button, a")) {
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const leftSide = event.clientX - bounds.left < bounds.width * 0.28;
    go(index + (leftSide ? -1 : 1));
  };

  const day = (value: string) =>
    formatDate(calendarDay(value), locale, { dateStyle: "long" });

  const body = renderCard(card, {
    t,
    locale,
    day,
    badgeName: (id) => (badges.has(id) ? badges(id) : id),
    tierName: (tier) => (tiers.has(tier) ? tiers(tier) : tier),
  });

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 z-[80] m-0 h-dvh max-h-none w-full max-w-none border-0 bg-paper p-0 text-ink open:flex open:flex-col backdrop:bg-paper"
    >
      <div className="flex items-center justify-between gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
        <p className="font-mono text-[12px] text-ink-2">
          {t("story.progress", { current: index + 1, total: cards.length })}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          {t("story.close")}
        </Button>
      </div>
      <div
        className="mx-4 mt-4 h-1 overflow-hidden rounded-full bg-paper-4 sm:mx-8"
        aria-hidden="true"
      >
        <div
          className="h-full bg-brand motion-reduce:transition-none"
          style={{ width: `${((index + 1) / cards.length) * 100}%` }}
        />
      </div>

      <div
        className="flex min-h-0 flex-1 cursor-pointer flex-col justify-center px-4 py-10 sm:px-8"
        onClick={onSurfaceClick}
      >
        <div
          aria-live="polite"
          aria-atomic="true"
          className="mx-auto w-full max-w-[860px]"
        >
          <p className="font-mono text-[12px] uppercase tracking-[0.16em] text-brand-text">
            {body.kicker}
          </p>
          <h2
            id={titleId}
            className={`mt-4 max-w-[16ch] font-display text-[clamp(48px,9vw,104px)] font-semibold leading-[0.95] tracking-[-0.035em] break-words ${body.tone}`}
          >
            {body.figure}
          </h2>
          <div className="mt-6 flex max-w-[38rem] flex-col gap-3 text-lg leading-snug text-ink-2 sm:text-xl">
            {body.lines.map((line, lineIndex) => (
              <p key={`${card.id}-${lineIndex}`}>{line}</p>
            ))}
          </div>
          {card.id === "summary" ? (
            <p className="mt-8">
              <Link
                href={`/character/${encodeURIComponent(characterName)}`}
                className="text-sm font-medium text-brand-text underline decoration-brand/40 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {t("story.profile")}
              </Link>
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
        <Button
          type="button"
          variant="outline"
          onClick={() => go(index - 1)}
          disabled={index === 0}
        >
          {t("story.back")}
        </Button>
        <p className="hidden text-center font-mono text-[11px] text-ink-2 sm:block">
          {t("story.hint")}
        </p>
        {index === cards.length - 1 ? (
          <Button type="button" onClick={onClose}>
            {t("story.startOver")}
          </Button>
        ) : (
          <Button type="button" onClick={() => go(index + 1)}>
            {t("story.next")}
          </Button>
        )}
      </div>
    </dialog>
  );
}

interface CardCopy {
  kicker: string;
  figure: string;
  lines: string[];
  tone: string;
}

function renderCard(
  card: StoryCard,
  ctx: {
    t: ReturnType<typeof useTranslations>;
    locale: AppLocale;
    day: (value: string) => string;
    badgeName: (id: string) => string;
    tierName: (tier: string) => string;
  },
): CardCopy {
  const { t, locale, day, badgeName, tierName } = ctx;
  const base = { tone: "text-ink" };

  switch (card.id) {
    case "intro":
      return {
        ...base,
        kicker: t("cards.intro.kicker"),
        figure: card.name,
        lines: [
          card.vocation
            ? t("cards.intro.line", {
                vocation: card.vocation,
                world: card.world,
              })
            : t("cards.intro.lineNoVocation", { world: card.world }),
          t("cards.intro.level", { level: formatNumber(card.level, locale) }),
        ],
      };
    case "xp":
      return {
        ...base,
        kicker: t("cards.xp.kicker"),
        figure: formatCompact(card.total, locale),
        lines: [
          t("cards.xp.line", { saves: card.saves }),
          ...(card.includesGaps ? [t("cards.xp.gaps")] : []),
        ],
      };
    case "best-day":
      return {
        ...base,
        kicker: t("cards.bestDay.kicker"),
        figure: formatCompact(card.xp, locale),
        tone: "text-gold-text",
        lines: [t("cards.bestDay.line", { day: day(card.day) })],
      };
    case "levels":
      return {
        ...base,
        kicker: t("cards.levels.kicker"),
        figure: t("cards.levels.figure", {
          gained: formatNumber(card.gained, locale),
        }),
        lines: [
          t(
            card.anchoredBefore ? "cards.levels.before" : "cards.levels.inside",
            {
              from: formatNumber(card.from, locale),
              to: formatNumber(card.to, locale),
            },
          ),
        ],
      };
    case "active-days":
      return {
        ...base,
        kicker: t("cards.activeDays.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [
          t("cards.activeDays.line", { count: card.count }),
          ...(card.gapped ? [t("cards.activeDays.gaps")] : []),
        ],
      };
    case "streak":
      return {
        ...base,
        kicker: t("cards.streak.kicker"),
        figure: formatNumber(card.days, locale),
        lines: [t("cards.streak.line")],
      };
    case "bosses":
      return {
        ...base,
        kicker: t("cards.bosses.kicker"),
        figure: formatNumber(card.count, locale),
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
        ...base,
        kicker: t("cards.achievements.kicker"),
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
    case "bestiary": {
      let line = t("cards.bestiary.unlockedOnly", { unlocked: card.unlocked });
      if (card.unlocked > 0 && card.completed > 0) {
        line = t("cards.bestiary.both", {
          unlocked: card.unlocked,
          completed: card.completed,
        });
      } else if (card.completed > 0) {
        line = t("cards.bestiary.completedOnly", { completed: card.completed });
      }
      return {
        ...base,
        kicker: t("cards.bestiary.kicker"),
        figure: formatNumber(card.unlocked + card.completed, locale),
        lines: [line],
      };
    }
    case "skills":
      return {
        ...base,
        kicker: t("cards.skills.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [t("cards.skills.line", { count: card.count })],
      };
    case "treasures":
      return {
        ...base,
        kicker: t("cards.treasures.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [t("cards.treasures.line", { count: card.count })],
      };
    case "level-ups":
      return {
        ...base,
        kicker: t("cards.levelUps.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [t("cards.levelUps.line", { count: card.count })],
      };
    case "deaths":
      return {
        ...base,
        kicker: t("cards.deaths.kicker"),
        figure: formatNumber(card.pve + card.pvp, locale),
        tone: "text-danger",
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
        ...base,
        kicker: t("cards.hunts.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [
          countLine,
          ...(card.favorite
            ? [t("cards.hunts.favorite", { name: card.favorite })]
            : []),
          ...(card.privateCount > 0
            ? [t("cards.hunts.private", { count: card.privateCount })]
            : []),
        ],
      };
    }
    case "profit":
      return {
        ...base,
        kicker: t("cards.profit.kicker"),
        figure: formatGoldKk(card.net, locale),
        tone: "text-gold-text",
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
        ...base,
        kicker: t("cards.badges.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [
          t("cards.badges.line", { count: card.count }),
          ...(named.length
            ? [t("cards.badges.names", { names: listOf(named, locale) })]
            : []),
        ],
      };
    }
    case "summary":
      return {
        ...base,
        kicker: t("cards.summary.kicker"),
        figure: t("cards.summary.title"),
        lines: card.highlights.map((highlight) => {
          switch (highlight.id) {
            case "xp":
              return t("cards.summary.xp", {
                total: formatCompact(highlight.total, locale),
              });
            case "levels":
              return t("cards.summary.levels", { gained: highlight.gained });
            case "active-days":
              return t("cards.summary.activeDays", { count: highlight.count });
            case "streak":
              return t("cards.summary.streak", { days: highlight.days });
            case "bosses":
              return t("cards.summary.bosses", { count: highlight.count });
            case "hunts":
              return t("cards.summary.hunts", { count: highlight.count });
            case "profit":
              return t("cards.summary.profit", {
                net: formatGoldKk(highlight.net, locale),
              });
            case "badges":
              return t("cards.summary.badges", { count: highlight.count });
            default:
              return "";
          }
        }),
      };
  }
}
