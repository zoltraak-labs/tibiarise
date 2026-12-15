"use client";

import {
  AnimatePresence,
  animate,
  domAnimation,
  LazyMotion,
  MotionConfig,
  m,
  useReducedMotion,
} from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import {
  type MouseEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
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
  const [nav, setNav] = useState({ index: 0, dir: 1 });
  const { index, dir } = nav;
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

  const goBy = useCallback(
    (delta: number) => {
      setNav((prev) => {
        const next = Math.max(
          0,
          Math.min(cards.length - 1, prev.index + delta),
        );
        return next === prev.index
          ? prev
          : { index: next, dir: next > prev.index ? 1 : -1 };
      });
    },
    [cards.length],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        Boolean(target.closest("button, a, input, textarea"));
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goBy(-1);
        return;
      }
      if (
        event.key === "ArrowRight" ||
        ((event.key === " " || event.key === "Enter") && !typing)
      ) {
        event.preventDefault();
        goBy(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goBy]);

  if (!card) return null;

  const onSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.closest("button, a")) {
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const leftSide = event.clientX - bounds.left < bounds.width * 0.28;
    goBy(leftSide ? -1 : 1);
  };

  const day = (value: string) =>
    formatDate(calendarDay(value), locale, { dateStyle: "long" });

  const methodItems = t.raw("method.items") as string[];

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
  const ease = [0.22, 1, 0.36, 1] as const;
  const cardVariants = {
    enter: (d: number) => ({ opacity: 0, x: d * 56 }),
    center: {
      opacity: 1,
      x: 0,
      transition: {
        duration: 0.4,
        ease,
        staggerChildren: 0.09,
        delayChildren: 0.08,
      },
    },
    exit: (d: number) => ({
      opacity: 0,
      x: d * -56,
      transition: { duration: 0.22, ease },
    }),
  };
  const itemVariants = {
    enter: { opacity: 0, y: 18 },
    center: { opacity: 1, y: 0, transition: { duration: 0.45, ease } },
    exit: { opacity: 0 },
  };

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          style={{ backgroundColor: stage.background, color: STAGE_INK }}
          className="fixed inset-0 z-[80] m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 p-0 transition-colors duration-500 open:flex open:flex-col backdrop:bg-black motion-reduce:transition-none"
        >
          <StoryArt key={card.id} art={stage.art} />

          <div className="relative flex gap-1.5 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
            {cards.map((item, segment) => (
              <span
                key={item.id}
                aria-hidden="true"
                className="h-1 flex-1 overflow-hidden rounded-full bg-[#0d0e10]/20"
              >
                <m.span
                  className="block h-full origin-left rounded-full bg-[#0d0e10]"
                  initial={false}
                  animate={{ scaleX: segment <= index ? 1 : 0 }}
                  transition={{ duration: 0.4, ease }}
                />
              </span>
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
            className="relative flex min-h-0 flex-1 cursor-pointer flex-col justify-center overflow-y-auto px-6 py-8 sm:px-8"
            onClick={onSurfaceClick}
          >
            <AnimatePresence mode="popLayout" custom={dir} initial={false}>
              <m.div
                key={card.id}
                custom={dir}
                variants={cardVariants}
                initial="enter"
                animate="center"
                exit="exit"
                aria-live="polite"
                aria-atomic="true"
                className="mx-auto flex w-full max-w-[860px] flex-col items-center text-center"
              >
                <m.p
                  variants={itemVariants}
                  className="inline-block rounded-full bg-[#0d0e10] px-4 py-1.5 font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-[#f2f2ef]"
                >
                  {body.kicker}
                </m.p>
                <m.h2
                  variants={itemVariants}
                  id={titleId}
                  className="mt-6 font-display text-[clamp(64px,16vw,168px)] font-semibold leading-[0.9] tracking-[-0.04em] break-words tabular-nums"
                >
                  <Figure figure={body.figure} count={body.count} />
                </m.h2>
                {body.stats ? (
                  <m.dl
                    variants={itemVariants}
                    className="mt-8 grid w-full max-w-[34rem] grid-cols-2 gap-3 sm:grid-cols-3"
                  >
                    {body.stats.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-[20px] bg-[#f2f2ef] px-4 py-3 text-left"
                      >
                        <dd className="font-display text-3xl font-semibold leading-none tracking-[-0.03em] sm:text-4xl">
                          {item.value}
                        </dd>
                        <dt className="mt-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#0d0e10]/70">
                          {item.label}
                        </dt>
                      </div>
                    ))}
                  </m.dl>
                ) : (
                  <m.div
                    variants={itemVariants}
                    className="mt-8 flex max-w-[34rem] flex-col gap-3 text-xl font-medium leading-snug sm:text-2xl"
                  >
                    {body.lines.map((line, lineIndex) => (
                      <p key={`${card.id}-${lineIndex}`}>{line}</p>
                    ))}
                  </m.div>
                )}
                {isSummary ? (
                  <m.div
                    variants={itemVariants}
                    className="mt-8 flex w-full max-w-[34rem] flex-col items-center gap-4"
                  >
                    <Link
                      href={`/character/${encodeURIComponent(characterName)}`}
                      className="text-base font-medium underline decoration-2 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d0e10]"
                    >
                      {t("story.profile")}
                    </Link>
                    <details className="w-full rounded-[20px] bg-[#0d0e10]/10 px-4 py-3 text-left text-sm">
                      <summary className="cursor-pointer font-medium">
                        {t("story.method")}
                      </summary>
                      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
                        {methodItems.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </details>
                  </m.div>
                ) : null}
              </m.div>
            </AnimatePresence>
            {isSummary ? <Confetti /> : null}
          </div>

          <div className="relative flex items-center justify-between gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
            <button
              type="button"
              onClick={() => goBy(-1)}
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
              onClick={() => (isSummary ? onClose() : goBy(1))}
              className={pill}
              style={{ backgroundColor: STAGE_INK, color: "#f2f2ef" }}
            >
              {isSummary ? t("story.startOver") : t("story.next")}
            </button>
          </div>
        </dialog>
      </LazyMotion>
    </MotionConfig>
  );
}

/** Counts up to the figure when the card appears. Reduced motion shows it whole. */
function Figure({
  figure,
  count,
}: {
  figure: string;
  count?: { value: number; format: (value: number) => string };
}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<number | null>(null);
  const target = count?.value;

  useEffect(() => {
    if (reduce || target === undefined || !Number.isFinite(target)) return;
    const controls = animate(0, target, {
      duration: 1.1,
      delay: 0.2,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setShown(latest),
      onComplete: () => setShown(null),
    });
    setShown(0);
    return () => controls.stop();
  }, [reduce, target]);

  if (!count || shown === null) return <>{figure}</>;
  return (
    <>
      <span className="sr-only">{figure}</span>
      <span aria-hidden="true">{count.format(Math.round(shown))}</span>
    </>
  );
}

const CONFETTI_COLOURS = [
  "#0d0e10",
  "#f2f2ef",
  "#f6d365",
  "#7fe3ac",
  "#ffa676",
];

/** One burst when the summary opens. Deterministic, so it never loops or reshuffles. */
function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.2;
        const reach = 160 + ((i * 37) % 180);
        return {
          key: i,
          style: {
            "--dx": `${Math.round(Math.cos(angle) * reach)}px`,
            "--dy": `${Math.round(Math.sin(angle) * reach - 60)}px`,
            "--rot": `${(i % 2 ? 1 : -1) * (180 + ((i * 53) % 360))}deg`,
            backgroundColor: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
            animationDelay: `${(i % 7) * 30}ms`,
          } as React.CSSProperties,
        };
      }),
    [],
  );
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-[30%] size-0"
    >
      {pieces.map((piece) => (
        <span
          key={piece.key}
          className="story-confetti absolute block h-3 w-2 rounded-[2px]"
          style={piece.style}
        />
      ))}
    </div>
  );
}

interface CardCopy {
  kicker: string;
  figure: string;
  lines: string[];
  /** Numeric cards count up to the figure. */
  count?: { value: number; format: (value: number) => string };
  /** The summary shows its numbers as tiles. */
  stats?: { value: string; label: string }[];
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
  const stat = (key: string, value: string) => [
    { value, label: t(`cards.summary.labels.${key}`) },
  ];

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
        count: {
          value: card.total,
          format: (n) => formatCompact(n, locale),
        },
        lines: [t("cards.xp.line")],
      };
    case "best-day":
      return {
        kicker: t("cards.bestDay.kicker"),
        figure: formatCompact(card.xp, locale),
        count: { value: card.xp, format: (n) => formatCompact(n, locale) },
        lines: [t("cards.bestDay.line", { day: day(card.day) })],
      };
    case "levels":
      return {
        kicker: t("cards.levels.kicker"),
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
    case "active-days":
      return {
        kicker: t("cards.activeDays.kicker"),
        figure: formatNumber(card.count, locale),
        count: { value: card.count, format: (n) => formatNumber(n, locale) },
        lines: [t("cards.activeDays.line", { count: card.count })],
      };
    case "streak":
      return {
        kicker: t("cards.streak.kicker"),
        figure: formatNumber(card.days, locale),
        count: { value: card.days, format: (n) => formatNumber(n, locale) },
        lines: [t("cards.streak.line")],
      };
    case "bosses":
      return {
        kicker: t("cards.bosses.kicker"),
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
      const total = card.unlocked + card.completed;
      let line = t("cards.bestiary.unlockedOnly", { total });
      if (card.unlocked > 0 && card.completed > 0) {
        line = t("cards.bestiary.both", {
          total,
          unlocked: card.unlocked,
          completed: card.completed,
        });
      } else if (card.completed > 0) {
        line = t("cards.bestiary.completedOnly", { total });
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
        count: { value: card.count, format: (n) => formatNumber(n, locale) },
        lines: [t("cards.skills.line", { count: card.count })],
      };
    case "treasures":
      return {
        kicker: t("cards.treasures.kicker"),
        figure: formatNumber(card.count, locale),
        count: { value: card.count, format: (n) => formatNumber(n, locale) },
        lines: [t("cards.treasures.line", { count: card.count })],
      };
    case "level-ups":
      return {
        kicker: t("cards.levelUps.kicker"),
        figure: formatNumber(card.count, locale),
        count: { value: card.count, format: (n) => formatNumber(n, locale) },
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
        count: { value: card.count, format: (n) => formatNumber(n, locale) },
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
        lines: [],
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
