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
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { StoryCard } from "@/domains/retrospectibia";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { STAGE_INK, StoryArt, stageFor } from "./story-art";
import { asLocale, type CardCopy, renderCard } from "./story-copy";
import { StoryShare } from "./story-share";
import { hasVisual, StoryParticles, StoryVisual } from "./story-visuals";

/** How long a card stays before the story moves on by itself. */
const CARD_MS = 7_000;
const VISUAL_CARD_MS = 9_000;
/** A press longer than this is a pause, not a tap. */
const HOLD_MS = 300;
const SWIPE_PX = 48;

const EASE = [0.22, 1, 0.36, 1] as const;
const POP = { type: "spring", stiffness: 320, damping: 18 } as const;

/**
 * Full-screen story. It plays by itself; tap the left edge or press Left to
 * go back, the rest or Right to go forward, swipe either way, and hold to
 * pause. With reduced motion it never moves on its own.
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
  const reduce = useReducedMotion() ?? false;
  const [nav, setNav] = useState({ index: 0, dir: 1 });
  const { index, dir } = nav;
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const press = useRef<{ x: number; y: number; at: number } | null>(null);
  const skipClick = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const card = cards[Math.min(index, cards.length - 1)];
  const isLast = index >= cards.length - 1;

  const close = () => {
    if (card) {
      track("retrospectibia_closed", {
        card: card.id,
        position: index + 1,
        cards: cards.length,
      });
    }
    onClose();
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // The page behind keeps its scrollbar otherwise.
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    nextRef.current?.focus({ preventScroll: true });
    const onCancel = (event: Event) => {
      event.preventDefault();
      closeRef.current();
    };
    dialog.addEventListener("cancel", onCancel);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      root.style.overflow = overflow;
      if (dialog.open) dialog.close();
    };
  }, []);

  const completed = useRef(false);
  useEffect(() => {
    if (!isLast || completed.current) return;
    completed.current = true;
    const persona = cards.find((item) => item.id === "persona");
    track("retrospectibia_completed", {
      cards: cards.length,
      persona: persona?.id === "persona" ? persona.type : "none",
    });
  }, [isLast, cards]);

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
        Boolean(target.closest("button, a, summary, input, textarea"));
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

  const interactive = (target: EventTarget) =>
    target instanceof Element &&
    Boolean(target.closest("button, a, summary, details"));

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    skipClick.current = false;
    if (interactive(event.target)) return;
    press.current = { x: event.clientX, y: event.clientY, at: Date.now() };
    setHeld(true);
  };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const start = press.current;
    press.current = null;
    setHeld(false);
    if (!start || event.type === "pointercancel") return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
      skipClick.current = true;
      goBy(dx < 0 ? 1 : -1);
    } else if (Date.now() - start.at > HOLD_MS) {
      skipClick.current = true;
    }
  };
  const onSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    if (skipClick.current || interactive(event.target)) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    goBy(event.clientX - bounds.left < bounds.width * 0.28 ? -1 : 1);
  };

  const intro = cards.find((item) => item.id === "intro");
  const body = renderCard(card, {
    t: t as never,
    locale,
    name: characterName,
    world: intro?.id === "intro" ? intro.world : "",
    badgeName: (id) => (badges.has(id) ? badges(id) : id),
    tierName: (tier) => (tiers.has(tier) ? tiers(tier) : tier),
  });

  const stage = stageFor(card.id);
  const isSummary = card.id === "summary";
  const visual = hasVisual(card);
  const stopped = paused || held;
  const pill =
    "inline-flex h-11 min-w-24 items-center justify-center rounded-full px-6 text-sm font-medium transition-[opacity,transform] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d0e10] disabled:opacity-40";
  const methodItems = t.raw("method.items") as string[];

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <dialog
          ref={dialogRef}
          aria-label={t("story.label", { name: characterName })}
          style={{
            backgroundColor: stageFor("intro").background,
            color: STAGE_INK,
          }}
          className="fixed inset-0 z-[80] m-0 h-dvh max-h-none w-full max-w-none select-none overflow-hidden border-0 p-0 open:flex open:flex-col backdrop:bg-black"
        >
          <AnimatePresence initial={false} custom={dir}>
            <m.div
              key={card.id}
              aria-hidden="true"
              custom={dir}
              className="absolute inset-0"
              style={{ backgroundColor: stage.background }}
              variants={
                reduce
                  ? { enter: { opacity: 0 }, center: { opacity: 1 }, exit: {} }
                  : {
                      enter: (d: number) => ({
                        clipPath: `circle(0% at ${d > 0 ? 100 : 0}% 85%)`,
                      }),
                      center: (d: number) => ({
                        clipPath: `circle(150% at ${d > 0 ? 100 : 0}% 85%)`,
                        transition: { duration: 0.75, ease: EASE },
                      }),
                      // Stays under the new colour until it is covered.
                      exit: { opacity: 1, transition: { duration: 0.8 } },
                    }
              }
              initial="enter"
              animate="center"
              exit="exit"
            >
              <StoryArt art={stage.art} />
              <StoryParticles id={card.id} />
            </m.div>
          </AnimatePresence>

          <div className="relative flex gap-1.5 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
            {cards.map((item, segment) => (
              <span
                key={item.id}
                aria-hidden="true"
                className="h-1 flex-1 overflow-hidden rounded-full bg-[#0d0e10]/20"
              >
                {segment === index && !isLast && !reduce ? (
                  <span
                    key={`run-${index}`}
                    className="story-progress block h-full origin-left rounded-full bg-[#0d0e10]"
                    style={{
                      animationDuration: `${visual || card.id === "persona" ? VISUAL_CARD_MS : CARD_MS}ms`,
                      animationPlayState: stopped ? "paused" : "running",
                    }}
                    onAnimationEnd={() => goBy(1)}
                  />
                ) : (
                  <span
                    className={`block h-full rounded-full bg-[#0d0e10] ${segment <= index ? "" : "opacity-0"}`}
                  />
                )}
              </span>
            ))}
          </div>
          <div className="relative flex items-center justify-between gap-4 px-4 pt-3 sm:px-8">
            <p className="font-mono text-[12px] font-medium">
              {t("story.progress", { current: index + 1, total: cards.length })}
            </p>
            <div className="flex items-center gap-2">
              {isLast || reduce ? null : (
                <button
                  type="button"
                  onClick={() => setPaused((value) => !value)}
                  aria-label={paused ? t("story.play") : t("story.pause")}
                  className={`${pill} size-11 min-w-0 px-0`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-6 fill-current"
                  >
                    <path
                      d={
                        paused
                          ? "M7 4.5v15l13-7.5z"
                          : "M6 4h4v16H6zM14 4h4v16h-4z"
                      }
                    />
                  </svg>
                </button>
              )}
              <button
                type="button"
                onClick={close}
                className={`${pill} min-w-0 border-2 px-5`}
                style={{ borderColor: STAGE_INK }}
              >
                {t("story.close")}
              </button>
            </div>
          </div>

          {/* Every gesture here also has a button and a key. */}
          <div
            className="relative flex min-h-0 flex-1 cursor-pointer touch-pan-y flex-col overflow-y-auto overflow-x-hidden px-6 py-5 sm:px-8"
            onClick={onSurfaceClick}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onPointerLeave={onPointerEnd}
            aria-live="polite"
            aria-atomic="true"
          >
            <AnimatePresence mode="popLayout" custom={dir} initial={false}>
              <m.div
                key={card.id}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: d * 80 }),
                  center: {
                    opacity: 1,
                    x: 0,
                    transition: {
                      duration: 0.5,
                      ease: EASE,
                      delay: 0.12,
                      delayChildren: 0.2,
                      staggerChildren: 0.16,
                    },
                  },
                  exit: (d: number) => ({
                    opacity: 0,
                    x: d * -80,
                    scale: 0.94,
                    transition: { duration: 0.25, ease: EASE },
                  }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                className="m-auto flex w-full max-w-[860px] flex-col items-center text-center"
              >
                <m.p
                  variants={{
                    enter: { opacity: 0, scale: 0.4, rotate: -10 },
                    center: {
                      opacity: 1,
                      scale: 1,
                      rotate: 0,
                      transition: POP,
                    },
                  }}
                  className="inline-block rounded-full bg-[#0d0e10] px-4 py-1.5 font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-[#f2f2ef]"
                >
                  {body.kicker}
                </m.p>
                {body.lead ? (
                  <Words
                    text={body.lead}
                    className="mt-5 max-w-[34rem] text-balance text-lg font-medium leading-snug sm:text-2xl"
                  />
                ) : null}
                {card.id === "persona" ? (
                  <PersonaReveal name={body.figure} />
                ) : (
                  <FigureTitle card={card} body={body} />
                )}
                {body.lines.length > 0 ? (
                  <div
                    className={`flex max-w-[36rem] flex-col gap-1.5 text-balance font-medium leading-snug ${isSummary ? "mt-4 text-lg" : "mt-5 text-lg sm:text-2xl"}`}
                  >
                    {body.lines.map((line, i) => (
                      <m.p
                        key={`${card.id}-${i + 1}`}
                        variants={{
                          enter: { opacity: 0, y: 22 },
                          center: {
                            opacity: 1,
                            y: 0,
                            transition: {
                              duration: 0.5,
                              ease: EASE,
                              // The persona explains itself after the reveal.
                              delay:
                                (card.id === "persona" ? 1.7 : 0.35) + i * 0.18,
                            },
                          },
                        }}
                      >
                        {line}
                      </m.p>
                    ))}
                  </div>
                ) : null}
                {visual ? (
                  <div className="mt-[clamp(1.25rem,4vh,2.5rem)] flex w-full justify-center">
                    <StoryVisual
                      card={card}
                      locale={locale}
                      labels={{
                        average: t("cards.bestDay.average"),
                        best: t("cards.bestDay.best"),
                        less: t("cards.activeDays.less"),
                        more: t("cards.activeDays.more"),
                      }}
                    />
                  </div>
                ) : null}
                {body.stats ? (
                  <Tiles stats={body.stats} compact={isSummary} />
                ) : null}
                {isSummary ? (
                  <m.div
                    variants={{
                      enter: { opacity: 0, y: 18 },
                      center: {
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.5, ease: EASE, delay: 0.7 },
                      },
                    }}
                    className="mt-5 flex w-full max-w-[40rem] cursor-auto flex-col items-center gap-3"
                  >
                    <StoryShare name={characterName} />
                    <Link
                      href={`/character/${encodeURIComponent(characterName)}`}
                      className="text-[15px] font-medium underline decoration-2 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0d0e10]"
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
            {isSummary || card.id === "persona" ? (
              <Confetti key={card.id} delayMs={isSummary ? 300 : 1500} />
            ) : null}
          </div>

          <div className="relative flex items-center justify-between gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 sm:px-8">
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
              ref={nextRef}
              type="button"
              onClick={() => (isSummary ? close() : goBy(1))}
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

/** A sentence that arrives word by word. */
function Words({ text, className }: { text: string; className: string }) {
  return (
    <m.p
      className={className}
      variants={{
        enter: {},
        center: { transition: { staggerChildren: 0.045 } },
      }}
    >
      {text.split(" ").map((word, i) => (
        <m.span
          key={`${word}-${i + 1}`}
          className="inline-block whitespace-pre"
          variants={{
            enter: { opacity: 0, y: 16, rotate: 4 },
            center: {
              opacity: 1,
              y: 0,
              rotate: 0,
              transition: { duration: 0.4, ease: EASE },
            },
          }}
        >
          {`${word} `}
        </m.span>
      ))}
    </m.p>
  );
}

/**
 * Font size at which the longest word fits the screen, so a long character
 * name never breaks in the middle of a word.
 */
function figureSize(text: string, crowded: boolean): string {
  const words = text.split(" ");
  const longest = Math.max(...words.map((word) => word.length), 4);
  const byWidth = Math.min(17, 150 / longest);
  const byHeight = (crowded ? 16 : 26) / Math.min(2, words.length);
  return `clamp(2rem, min(${byWidth.toFixed(1)}vw, ${byHeight + 3}vh, ${Math.round(1500 / longest)}px), 10.5rem)`;
}

/** Bosses land like a stamp and deaths fall over. Everything else springs up. */
const ENTRANCES: Partial<
  Record<
    StoryCard["id"],
    { opacity: number; scale?: number; rotate?: number; y?: number }
  >
> = {
  bosses: { opacity: 0, scale: 3.2, rotate: -14 },
  "best-day": { opacity: 0, scale: 2.4 },
  deaths: { opacity: 0, y: -260, rotate: 24 },
};

function FigureTitle({ card, body }: { card: StoryCard; body: CardCopy }) {
  // "128,14 bi" is one figure: keep the unit on the same line.
  const figure = body.count
    ? body.figure.replaceAll(" ", "\u00a0")
    : body.figure;
  const crowded = hasVisual(card) || Boolean(body.stats);
  return (
    <m.h2
      variants={{
        enter: ENTRANCES[card.id] ?? { opacity: 0, scale: 0.6, y: 40 },
        center: {
          opacity: 1,
          scale: 1,
          y: 0,
          rotate: 0,
          transition: { type: "spring", stiffness: 210, damping: 16 },
        },
      }}
      style={{ fontSize: figureSize(figure, crowded) }}
      className={`font-display font-semibold leading-[0.95] tracking-[-0.04em] tabular-nums ${card.id === "summary" ? "mt-3" : "mt-4"}`}
    >
      {body.count ? (
        <Figure figure={figure} count={body.count} />
      ) : (
        <Letters text={figure} />
      )}
    </m.h2>
  );
}

/** Text figures spell themselves out, one letter at a time. */
function Letters({ text }: { text: string }) {
  let position = 0;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, w) => (
          <span key={`${word}-${w + 1}`}>
            {w > 0 ? " " : null}
            <span className="inline-block whitespace-nowrap">
              {[...word].map((letter) => {
                position += 1;
                return (
                  <m.span
                    key={`letter-${position}`}
                    className="inline-block"
                    initial={{ opacity: 0, y: "0.5em", rotate: 12 }}
                    animate={{ opacity: 1, y: 0, rotate: 0 }}
                    transition={{ ...POP, delay: 0.35 + position * 0.035 }}
                  >
                    {letter}
                  </m.span>
                );
              })}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}

/** A card held face down for a beat, then turned over. */
function PersonaReveal({ name }: { name: string }) {
  const reduce = useReducedMotion();
  return (
    <div className="mt-6 w-full max-w-[38rem] [perspective:1200px]">
      <m.div
        initial={reduce ? false : { rotateY: 180, scale: 0.7, y: 60 }}
        animate={{ rotateY: 0, scale: 1, y: 0 }}
        transition={{
          rotateY: { delay: 1.1, duration: 0.8, ease: EASE },
          scale: { delay: 0.3, ...POP },
          y: { delay: 0.3, ...POP },
        }}
        className="relative [transform-style:preserve-3d]"
      >
        <div className="relative overflow-hidden rounded-[28px] bg-[#0d0e10] px-5 py-[clamp(1.75rem,6vh,3.5rem)] text-[#f6d365] shadow-[0_24px_60px_rgba(13,14,16,0.35)] [backface-visibility:hidden]">
          <span
            aria-hidden="true"
            className="story-sheen absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent motion-reduce:hidden"
          />
          <h2
            className="relative font-display font-semibold leading-[0.95] tracking-[-0.03em]"
            style={{
              fontSize: `clamp(2rem, min(${Math.min(13, 115 / Math.max(...name.split(" ").map((word) => word.length))).toFixed(1)}vw, 13vh), 6rem)`,
            }}
          >
            {name}
          </h2>
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center rounded-[28px] bg-[#0d0e10] [backface-visibility:hidden] [transform:rotateY(180deg)]"
        >
          <svg viewBox="0 0 12 12" className="size-16 fill-[#8c8dff]">
            <path d="M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z" />
          </svg>
        </div>
      </m.div>
    </div>
  );
}

function Tiles({
  stats,
  compact,
}: {
  stats: NonNullable<CardCopy["stats"]>;
  compact: boolean;
}) {
  return (
    <m.dl
      variants={{
        enter: {},
        center: { transition: { staggerChildren: 0.08, delayChildren: 0.3 } },
      }}
      className={`flex w-full flex-wrap justify-center gap-2 sm:gap-3 ${compact ? "mt-4 max-w-[46rem]" : "mt-7 max-w-[36rem]"}`}
    >
      {stats.map((item) => (
        <m.div
          key={item.label}
          variants={{
            enter: { opacity: 0, y: 40, scale: 0.8, rotate: -4 },
            center: { opacity: 1, y: 0, scale: 1, rotate: 0, transition: POP },
          }}
          className={`flex min-w-[calc(50%-0.5rem)] flex-1 flex-col-reverse justify-end gap-1.5 rounded-[20px] bg-[#f2f2ef] px-4 py-3 text-left ${compact ? "sm:min-w-[10rem]" : "sm:min-w-[14rem]"}`}
        >
          <dt className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#0d0e10]/70">
            {item.label}
          </dt>
          <dd className="m-0 font-display text-[clamp(1.6rem,4vh,2.25rem)] font-semibold leading-none tracking-[-0.03em]">
            {item.value}
          </dd>
        </m.div>
      ))}
    </m.dl>
  );
}

/** Counts up to the figure when the card appears. Reduced motion shows it whole. */
function Figure({
  figure,
  count,
}: {
  figure: string;
  count: NonNullable<CardCopy["count"]>;
}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<number | null>(null);
  const target = count.value;

  useEffect(() => {
    if (reduce || !Number.isFinite(target)) return;
    const controls = animate(0, target, {
      duration: 1.5,
      delay: 0.3,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setShown(latest),
      onComplete: () => setShown(null),
    });
    setShown(0);
    return () => controls.stop();
  }, [reduce, target]);

  if (shown === null) return <>{figure}</>;
  return (
    <>
      <span className="sr-only">{figure}</span>
      <span aria-hidden="true">
        {count.format(Math.round(shown)).replaceAll(" ", "\u00a0")}
      </span>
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

/** One burst for the persona and one for the summary. Deterministic, so it never loops or reshuffles. */
function Confetti({ delayMs }: { delayMs: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 56 }, (_, i) => {
        const angle = (i / 56) * Math.PI * 2 + (i % 3) * 0.2;
        const reach = 180 + ((i * 37) % 320);
        return {
          key: i,
          style: {
            "--dx": `${Math.round(Math.cos(angle) * reach)}px`,
            "--dy": `${Math.round(Math.sin(angle) * reach - 60)}px`,
            "--rot": `${(i % 2 ? 1 : -1) * (180 + ((i * 53) % 360))}deg`,
            backgroundColor: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
            animationDelay: `${delayMs + (i % 7) * 30}ms`,
          } as React.CSSProperties,
        };
      }),
    [delayMs],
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
