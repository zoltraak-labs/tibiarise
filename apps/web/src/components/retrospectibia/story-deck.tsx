"use client";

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
import { STAGE_INK, StoryArt, stageFor } from "./story-art";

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

  const stage = stageFor(card.id);
  const isSummary = card.id === "summary";
  const pill =
    "inline-flex h-11 min-w-24 items-center justify-center rounded-full px-6 text-sm font-medium transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-40";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      style={{ backgroundColor: stage.background, color: STAGE_INK }}
      className="fixed inset-0 z-[80] m-0 h-dvh max-h-none w-full max-w-none border-0 p-0 transition-colors duration-300 open:flex open:flex-col backdrop:bg-black motion-reduce:transition-none"
    >
      <StoryArt art={stage.art} />

      <div className="relative flex gap-1.5 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
        {cards.map((item, segment) => (
          <span
            key={item.id}
            aria-hidden="true"
            className="h-1 flex-1 rounded-full"
            style={{
              backgroundColor: STAGE_INK,
              opacity: segment <= index ? 1 : 0.2,
            }}
          />
        ))}
      </div>
      <div className="relative flex items-center justify-between gap-4 px-4 pt-3 sm:px-8">
        <p className="font-mono text-[12px] font-medium">
          {t("story.progress", { current: index + 1, total: cards.length })}
        </p>
        <button
          type="button"
          onClick={onClose}
          className={`${pill} min-w-0 border-2 px-5`}
          style={{ borderColor: STAGE_INK }}
        >
          {t("story.close")}
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 cursor-pointer flex-col justify-center px-6 py-8 sm:px-8"
        onClick={onSurfaceClick}
      >
        <div
          key={card.id}
          aria-live="polite"
          aria-atomic="true"
          className="story-rise mx-auto flex w-full max-w-[860px] flex-col items-center text-center"
        >
          <p className="inline-block rounded-full bg-[#0d0e10] px-4 py-1.5 font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-[#f2f2ef]">
            {body.kicker}
          </p>
          <h2
            id={titleId}
            className="mt-6 font-display text-[clamp(64px,16vw,168px)] font-semibold leading-[0.9] tracking-[-0.04em] break-words"
          >
            {body.figure}
          </h2>
          <div
            className={
              isSummary
                ? "mt-8 flex w-full max-w-[34rem] flex-col divide-y-2 divide-[#0d0e10]/15 rounded-[24px] bg-[#f2f2ef] px-6 py-2 text-left text-lg font-medium leading-snug sm:text-xl"
                : "mt-8 flex max-w-[34rem] flex-col gap-3 text-xl font-medium leading-snug sm:text-2xl"
            }
          >
            {body.lines.map((line, lineIndex) => (
              <p
                key={`${card.id}-${lineIndex}`}
                className={isSummary ? "py-3" : undefined}
              >
                {line}
              </p>
            ))}
          </div>
          {isSummary ? (
            <p className="mt-8">
              <Link
                href={`/character/${encodeURIComponent(characterName)}`}
                className="text-base font-medium underline decoration-2 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d0e10]"
              >
                {t("story.profile")}
              </Link>
            </p>
          ) : null}
        </div>
      </div>

      <div className="relative flex items-center justify-between gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={index === 0}
          className={`${pill} border-2`}
          style={{ borderColor: STAGE_INK }}
        >
          {t("story.back")}
        </button>
        <p className="hidden text-center font-mono text-[11px] font-medium sm:block">
          {t("story.hint")}
        </p>
        <button
          type="button"
          onClick={() => (isSummary ? onClose() : go(index + 1))}
          className={pill}
          style={{ backgroundColor: STAGE_INK, color: "#f2f2ef" }}
        >
          {isSummary ? t("story.startOver") : t("story.next")}
        </button>
      </div>
    </dialog>
  );
}

interface CardCopy {
  kicker: string;
  figure: string;
  lines: string[];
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

  switch (card.id) {
    case "intro":
      return {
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
        kicker: t("cards.xp.kicker"),
        figure: formatCompact(card.total, locale),
        lines: [
          t("cards.xp.line", { saves: card.saves }),
          ...(card.includesGaps ? [t("cards.xp.gaps")] : []),
        ],
      };
    case "best-day":
      return {
        kicker: t("cards.bestDay.kicker"),
        figure: formatCompact(card.xp, locale),
        lines: [t("cards.bestDay.line", { day: day(card.day) })],
      };
    case "levels":
      return {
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
        kicker: t("cards.activeDays.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [
          t("cards.activeDays.line", { count: card.count }),
          ...(card.gapped ? [t("cards.activeDays.gaps")] : []),
        ],
      };
    case "streak":
      return {
        kicker: t("cards.streak.kicker"),
        figure: formatNumber(card.days, locale),
        lines: [t("cards.streak.line")],
      };
    case "bosses":
      return {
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
        kicker: t("cards.bestiary.kicker"),
        figure: formatNumber(card.unlocked + card.completed, locale),
        lines: [line],
      };
    }
    case "skills":
      return {
        kicker: t("cards.skills.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [t("cards.skills.line", { count: card.count })],
      };
    case "treasures":
      return {
        kicker: t("cards.treasures.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [t("cards.treasures.line", { count: card.count })],
      };
    case "level-ups":
      return {
        kicker: t("cards.levelUps.kicker"),
        figure: formatNumber(card.count, locale),
        lines: [t("cards.levelUps.line", { count: card.count })],
      };
    case "deaths":
      return {
        kicker: t("cards.deaths.kicker"),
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
        kicker: t("cards.profit.kicker"),
        figure: formatGoldKk(card.net, locale),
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
