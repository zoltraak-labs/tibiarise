"use client";

import {
  ArrowCounterClockwise,
  Camera,
  CursorClick,
  Diamond,
  EyeSlash,
  Fire,
  Heart,
  type Icon,
  Image as ImageIcon,
  Lightning,
  MonitorPlay,
  Snowflake,
  Stack,
  Sword,
  Timer,
} from "@phosphor-icons/react";
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
} from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
const VIEWPORT = { once: true, margin: "0px 0px -12% 0px" } as const;

/**
 * The three things the companion puts over the game: mirrors, timers and
 * Snap. The scene is drawn here, with no Tibia art in it.
 */
export function InGameShowcase() {
  return (
    <div className="flex flex-col gap-4">
      <MirrorStage />
      <div className="grid gap-4 md:grid-cols-2">
        <TimersCard />
        <SnapCard />
      </div>
      <Facts />
    </div>
  );
}

// --- mirrors -----------------------------------------------------------------

type SlotId = "ring" | "fire" | "ice" | "storm" | "heal" | "rage";
type Slot = {
  id: SlotId;
  Icon: Icon;
  tile: string;
  /** Length of the fake cooldown, in seconds. */
  every: number;
  /** Where the mirror lands, in pixels from the middle of the stage. */
  at: { x: number; y: number };
};

const SLOTS: Slot[] = [
  {
    id: "fire",
    Icon: Fire,
    tile: "from-[#ff9a3d] to-[#a3280c]",
    every: 4,
    at: { x: -112, y: 62 },
  },
  {
    id: "ice",
    Icon: Snowflake,
    tile: "from-[#8fe2ff] to-[#1c5c94]",
    every: 6,
    at: { x: 0, y: 106 },
  },
  {
    id: "storm",
    Icon: Lightning,
    tile: "from-[#d9a8ff] to-[#5b2a9c]",
    every: 8,
    at: { x: 112, y: 62 },
  },
  {
    id: "heal",
    Icon: Heart,
    tile: "from-[#8df2ac] to-[#1a7041]",
    every: 2,
    at: { x: 112, y: -62 },
  },
  {
    id: "rage",
    Icon: Sword,
    tile: "from-[#ff8a80] to-[#8c1d2b]",
    every: 10,
    at: { x: -112, y: -62 },
  },
  {
    id: "ring",
    Icon: Diamond,
    tile: "from-[#ffe28a] to-[#96650d]",
    every: 60,
    at: { x: 0, y: -112 },
  },
];

/** The ones the demo places before the visitor takes over. */
const DEMO: SlotId[] = ["ring", "rage", "storm"];
/** The mirror that shows a joined timer. */
const WITH_TIMER: SlotId = "rage";

type Point = { x: number; y: number };
const slotOf = (id: SlotId) => SLOTS.find((slot) => slot.id === id) as Slot;

function Tile({
  slot,
  now,
  big = false,
}: {
  slot: Slot;
  now: number;
  big?: boolean;
}) {
  const left = slot.every - (now % slot.every);
  return (
    <span
      className={cn(
        "relative flex size-full items-center justify-center overflow-hidden bg-gradient-to-br",
        slot.tile,
      )}
    >
      <slot.Icon
        size={big ? 34 : 20}
        weight="fill"
        className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]"
        aria-hidden="true"
      />
      <span
        className={cn(
          "absolute bottom-0 right-1 font-mono font-medium text-white [text-shadow:0_1px_2px_#000,0_0_3px_#000]",
          big ? "text-[15px]" : "text-[10px]",
        )}
      >
        {left}
      </span>
    </span>
  );
}

const SPRITES = {
  hero: [
    "..5555..",
    ".577775.",
    ".571175.",
    "..7777..",
    ".244442.",
    "24444442",
    "2.4444.2",
    "..3..3..",
    ".33..33.",
  ],
  foe: [
    ".6....6.",
    ".66..66.",
    "..6666..",
    ".616616.",
    "..6666..",
    "66666666",
    "6.6666.6",
    "..6..6..",
    ".66..66.",
  ],
} as const;
const PIXELS: Record<string, string> = {
  1: "#15161A",
  2: "#b5453c",
  3: "#4a2d14",
  4: "#9aa1ad",
  5: "#8C8DFF",
  6: "#7c4436",
  7: "#e9b98d",
};

function Sprite({ name, size }: { name: keyof typeof SPRITES; size: number }) {
  return (
    <svg
      width={size}
      height={(size * 9) / 8}
      viewBox="0 0 8 9"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {SPRITES[name].flatMap((row, y) =>
        [...row].map((pixel, x) =>
          pixel === "." ? null : (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1.02"
              height="1.02"
              fill={PIXELS[pixel]}
            />
          ),
        ),
      )}
    </svg>
  );
}

function MirrorStage() {
  const t = useTranslations("CompanionLanding.inGame.mirrors");
  const reduce = useReducedMotion() ?? false;
  const stage = useRef<HTMLDivElement>(null);
  const slots = useRef(new Map<SlotId, HTMLButtonElement>());
  const seen = useInView(stage, { margin: "-20% 0px" });
  const [now, setNow] = useState(0);
  const [placed, setPlaced] = useState<SlotId[]>([]);
  const [carry, setCarry] = useState<SlotId | null>(null);
  const [cursor, setCursor] = useState<Point | null>(null);
  const [taken, setTaken] = useState(false);

  useEffect(() => {
    if (!seen || reduce) return;
    const clock = setInterval(() => setNow((value) => value + 1), 1000);
    return () => clearInterval(clock);
  }, [seen, reduce]);

  /** A slot's middle, in pixels from the middle of the stage. */
  const origin = useCallback((id: SlotId): Point => {
    const box = stage.current?.getBoundingClientRect();
    const slot = slots.current.get(id)?.getBoundingClientRect();
    if (!box || !slot) return { x: 0, y: 0 };
    return {
      x: slot.left + slot.width / 2 - (box.left + box.width / 2),
      y: slot.top + slot.height / 2 - (box.top + box.height / 2),
    };
  }, []);

  // The demo: pick up an icon, put it down, three times, then start over. It
  // stops for good when the visitor clicks an icon.
  useEffect(() => {
    if (reduce) {
      if (!taken) setPlaced(DEMO);
      return;
    }
    if (!seen || taken) return;
    let stopped = false;
    const wait = (ms: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, ms));
    (async () => {
      while (!stopped) {
        setPlaced([]);
        setCarry(null);
        await wait(500);
        for (const id of DEMO) {
          if (stopped) return;
          setCursor(origin(id));
          await wait(950);
          if (stopped) return;
          setCarry(id);
          await wait(350);
          if (stopped) return;
          setCursor(slotOf(id).at);
          await wait(900);
          if (stopped) return;
          setCarry(null);
          setPlaced((list) => [...list, id]);
          await wait(500);
        }
        if (stopped) return;
        setCursor(null);
        await wait(5200);
      }
    })();
    return () => {
      stopped = true;
    };
  }, [seen, taken, reduce, origin]);

  function toggle(id: SlotId) {
    if (!taken) {
      setTaken(true);
      setCarry(null);
      setCursor(null);
      setPlaced([id]);
      return;
    }
    setPlaced((list) =>
      list.includes(id) ? list.filter((item) => item !== id) : [...list, id],
    );
  }

  const step = taken || !cursor ? null : carry ? 2 : 1;

  return (
    <motion.article
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.8, ease: EASE }}
      className="overflow-hidden rounded-[28px] border border-white/[0.07] bg-[#0D0E10] text-[#F2F2EF] shadow-[0_40px_120px_-50px_rgba(140,141,255,0.5)]"
    >
      <div
        ref={stage}
        className="relative h-[440px] overflow-hidden bg-[#34322f] sm:h-[480px]"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[conic-gradient(#3b3936_25%,#312f2c_0_50%,#3b3936_0_75%,#312f2c_0)] bg-[length:96px_96px] bg-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(70%_70%_at_50%_46%,transparent_30%,rgba(13,14,16,0.82)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          <span className="absolute -top-4 left-1/2 h-1.5 w-12 -translate-x-1/2 rounded-full bg-black/60 p-px">
            <span className="block h-full w-4/5 rounded-full bg-[#7FE3AC]" />
          </span>
          <Sprite name="hero" size={48} />
        </div>
        {[
          "left-[12%] top-[24%]",
          "right-[12%] top-[34%] max-sm:hidden",
          "left-[18%] top-[62%] max-sm:hidden",
        ].map((where, index) => (
          <motion.div
            key={where}
            aria-hidden="true"
            animate={reduce ? undefined : { x: [0, 10, 0], y: [0, -6, 0] }}
            transition={{
              duration: 4 + index,
              repeat: Number.POSITIVE_INFINITY,
              ease: "easeInOut",
            }}
            className={cn("absolute opacity-70", where)}
          >
            <Sprite name="foe" size={44} />
          </motion.div>
        ))}

        <ol className="absolute left-4 top-4 z-10 flex flex-wrap gap-2 sm:left-6 sm:top-6">
          {[t("step1"), t("step2")].map((label, index) => (
            <li
              key={label}
              className={cn(
                "flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors duration-300",
                step === index + 1
                  ? "bg-[#8C8DFF] text-[#0D0E10]"
                  : "bg-[#0D0E10]/80 text-[#C9CBD1]",
              )}
            >
              <span className="font-mono text-[12px]">{index + 1}</span>
              {label}
            </li>
          ))}
        </ol>

        <AnimatePresence>
          {placed.map((id) => (
            <PlacedMirror
              key={id}
              slot={slotOf(id)}
              now={now}
              from={taken ? origin(id) : slotOf(id).at}
              timer={id === WITH_TIMER}
            />
          ))}
        </AnimatePresence>

        {cursor && (
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{ x: cursor.x, y: cursor.y }}
            transition={{ duration: 0.8, ease: [0.5, 0, 0.2, 1] }}
            className="pointer-events-none absolute left-1/2 top-1/2 z-20"
          >
            <AnimatePresence>
              {carry && (
                <motion.span
                  initial={{ scale: 0.6 }}
                  animate={{ scale: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0 } }}
                  transition={{ type: "spring", stiffness: 320, damping: 22 }}
                  className="absolute -left-9 -top-9 block size-[72px] overflow-hidden rounded-[6px] shadow-[0_18px_40px_rgba(0,0,0,0.6)] ring-2 ring-[#8C8DFF]"
                >
                  <Tile slot={slotOf(carry)} now={now} big />
                </motion.span>
              )}
            </AnimatePresence>
            <svg
              width="22"
              height="26"
              viewBox="0 0 22 26"
              className="relative drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
              aria-hidden="true"
            >
              <path
                d="M2 2l17 12-7.5 1.2L8 23z"
                fill="#fff"
                stroke="#0D0E10"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>
        )}

        {taken && (
          <button
            type="button"
            aria-label={t("replay")}
            title={t("replay")}
            onClick={() => {
              setPlaced([]);
              setTaken(false);
            }}
            className="press absolute right-3 top-14 z-20 flex size-11 items-center justify-center rounded-full bg-[#0D0E10]/80 text-[#C9CBD1] hover:text-white sm:right-6 sm:top-5 focus-visible:outline-2 focus-visible:outline-brand"
          >
            <ArrowCounterClockwise size={18} aria-hidden="true" />
          </button>
        )}

        <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-center gap-1.5 bg-[#0D0E10]/90 px-3 py-3 sm:gap-2">
          {SLOTS.map((slot) => {
            const on = placed.includes(slot.id);
            return (
              <button
                key={slot.id}
                ref={(node) => {
                  if (node) slots.current.set(slot.id, node);
                  else slots.current.delete(slot.id);
                }}
                type="button"
                aria-pressed={on}
                aria-label={t(`slots.${slot.id}`)}
                onClick={() => toggle(slot.id)}
                className={cn(
                  "press size-11 overflow-hidden rounded-[6px] ring-1 ring-white/20 transition-shadow hover:ring-2 hover:ring-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:size-12",
                  on && "ring-2 ring-[#8C8DFF]",
                )}
              >
                <Tile slot={slot} now={now} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid gap-3 p-6 sm:p-8 md:grid-cols-[1fr_1.2fr] md:gap-10">
        <h3 className="text-[clamp(24px,3vw,32px)] font-semibold leading-tight tracking-[-0.02em]">
          {t("title")}
        </h3>
        <div className="flex flex-col gap-2 text-[16px] leading-relaxed text-[#C9CBD1]">
          <p>{t("text")}</p>
          <p className="flex items-center gap-2 text-[14px] text-[#A9AAFF]">
            <CursorClick size={18} aria-hidden="true" className="shrink-0" />
            {t("try")}
          </p>
        </div>
      </div>
    </motion.article>
  );
}

function PlacedMirror({
  slot,
  now,
  from,
  timer,
}: {
  slot: Slot;
  now: number;
  from: Point;
  timer: boolean;
}) {
  const left = slot.every - (now % slot.every);
  return (
    <motion.div
      aria-hidden="true"
      initial={{ x: from.x, y: from.y, scale: 0.7 }}
      animate={{ x: slot.at.x, y: slot.at.y, scale: 1 }}
      exit={{ opacity: 0, scale: 0.7 }}
      transition={{ type: "spring", stiffness: 220, damping: 24 }}
      className="pointer-events-none absolute left-1/2 top-1/2 z-10"
    >
      <span className="absolute -left-9 -top-9 block w-[72px]">
        <span className="block size-[72px] overflow-hidden rounded-[6px] shadow-[0_10px_30px_rgba(0,0,0,0.55)] ring-1 ring-white/40">
          <Tile slot={slot} now={now} big />
        </span>
        {timer && (
          <span className="relative mt-1 block h-[18px] overflow-hidden rounded-[4px] bg-[#0D0E10]">
            <span
              className={cn(
                "absolute inset-y-0 left-0 transition-[width] duration-1000 ease-linear",
                left <= 3 ? "bg-[#a87405]" : "bg-[#5556b8]",
              )}
              style={{ width: `${(left / slot.every) * 100}%` }}
            />
            <span className="relative block text-center font-mono text-[12px] leading-[18px] text-white">
              {left}s
            </span>
          </span>
        )}
      </span>
    </motion.div>
  );
}

// --- timers and Snap -------------------------------------------------------------

function Card({
  icon,
  title,
  text,
  delay = 0,
  children,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  delay?: number;
  children: ReactNode;
}) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.8, ease: EASE, delay }}
      className="flex min-w-0 flex-col overflow-hidden rounded-[28px] border border-white/[0.07] bg-[#0D0E10] text-[#F2F2EF]"
    >
      <div className="flex h-[280px] items-center justify-center overflow-hidden bg-[radial-gradient(120%_90%_at_50%_0%,#1E1F38_0%,#0D0E10_70%)] p-6">
        {children}
      </div>
      <div className="flex flex-col gap-2 p-6 sm:p-8 sm:pt-4">
        <h3 className="flex items-center gap-2.5 text-[22px] font-semibold tracking-[-0.01em]">
          <span className="text-[#A9AAFF]">{icon}</span>
          {title}
        </h3>
        <p className="text-[15px] leading-relaxed text-[#C9CBD1]">{text}</p>
      </div>
    </motion.article>
  );
}

function Key({ children, down }: { children: ReactNode; down?: boolean }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-9 min-w-9 items-center justify-center rounded-[9px] border border-white/15 px-2.5 font-mono text-[13px] transition-all duration-150",
        down
          ? "translate-y-[3px] border-[#8C8DFF] bg-[#8C8DFF] text-[#0D0E10]"
          : "bg-[#202227] shadow-[0_3px_0_#34363C]",
      )}
    >
      {children}
    </kbd>
  );
}

/** A counter that runs while the element is on screen: 0, 1, 2... */
function useBeat(ms: number, length: number, still: number) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion() ?? false;
  const seen = useInView(ref, { margin: "-10% 0px" });
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!seen || reduce) return;
    const clock = setInterval(
      () => setBeat((value) => (value + 1) % length),
      ms,
    );
    return () => clearInterval(clock);
  }, [seen, reduce, ms, length]);
  return [ref, reduce ? still : beat] as const;
}

const TYPED = "Utito Tempo 10s";
const PRESS_AT = TYPED.length + 8;
const RUN_FROM = PRESS_AT + 3;
const BEATS = RUN_FROM + 110;

function TimersCard() {
  const t = useTranslations("CompanionLanding.inGame.timers");
  const locale = useLocale();
  const [ref, beat] = useBeat(100, BEATS, RUN_FROM + 30);
  const left = Math.max(0, 100 - (beat - RUN_FROM));
  const running = beat >= RUN_FROM;
  const rows = [
    ...(running
      ? [
          {
            name: "Utito Tempo",
            time:
              left === 0
                ? t("done")
                : (left / 10).toLocaleString(locale, {
                    minimumFractionDigits: 1,
                  }),
            share: left === 0 ? 1 : left / 100,
            tone:
              left === 0
                ? "bg-[#1f7a4c]"
                : left <= 30
                  ? "bg-[#a87405]"
                  : "bg-[#5556b8]",
          },
        ]
      : []),
    {
      name: "Ring of Healing",
      time: "4:12",
      share: 0.56,
      tone: "bg-[#5556b8]",
    },
    { name: "Boss", time: "19:41:08", share: 0.98, tone: "bg-[#5556b8]" },
  ];

  return (
    <Card
      icon={<Timer size={24} weight="bold" aria-hidden="true" />}
      title={t("title")}
      text={t("text")}
    >
      <div
        ref={ref}
        aria-hidden="true"
        className="flex w-full max-w-[360px] flex-col gap-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-11 flex-1 items-center rounded-full bg-[#202227] px-4 text-[15px]">
            {TYPED.slice(0, beat)}
            <span className="ml-0.5 h-5 w-px animate-pulse bg-[#A9AAFF]" />
          </span>
          <Key down={beat >= PRESS_AT && beat < RUN_FROM}>5</Key>
        </div>
        <ul className="flex h-[124px] flex-col gap-1.5">
          <AnimatePresence initial={false} mode="popLayout">
            {rows.map((row) => (
              <motion.li
                key={row.name}
                layout
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 28 }}
                className="relative flex h-9 items-center justify-between overflow-hidden rounded-[8px] bg-[#202227] px-3.5 text-[14px] font-medium"
              >
                <span
                  className={cn("absolute inset-y-0 left-0", row.tone)}
                  style={{ width: `${row.share * 100}%` }}
                />
                <span className="relative">{row.name}</span>
                <span className="relative font-mono">{row.time}</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
    </Card>
  );
}

function SnapCard() {
  const t = useTranslations("CompanionLanding.inGame.snap");
  const [ref, beat] = useBeat(900, 7, 4);
  const pasted = beat >= 3;
  return (
    <Card
      delay={0.08}
      icon={<Camera size={24} weight="bold" aria-hidden="true" />}
      title={t("title")}
      text={t("text")}
    >
      <div
        ref={ref}
        aria-hidden="true"
        className="flex w-full max-w-[360px] flex-col items-center gap-5"
      >
        <div className="flex items-center gap-2">
          <Key down={beat === 1}>Ctrl</Key>
          <Key down={beat === 1}>Shift</Key>
          <Key down={beat === 1}>S</Key>
        </div>
        <div className="flex h-[158px] w-full flex-col justify-end gap-2.5 rounded-[18px] bg-[#16171A] p-3.5">
          <AnimatePresence>
            {pasted && (
              <motion.span
                initial={{ opacity: 0, y: -46, scale: 1.25 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ type: "spring", stiffness: 240, damping: 22 }}
                className="relative flex h-[72px] w-[128px] items-center justify-center overflow-hidden rounded-[10px] bg-[conic-gradient(#3b3936_25%,#312f2c_0_50%,#3b3936_0_75%,#312f2c_0)] bg-[length:32px_32px] ring-1 ring-white/15"
              >
                <Sprite name="hero" size={26} />
              </motion.span>
            )}
          </AnimatePresence>
          <span className="flex h-11 items-center gap-2.5 rounded-[12px] bg-[#202227] px-3.5 text-[14px] text-[#9A9DA5]">
            <ImageIcon size={18} />
            {pasted ? t("pasted") : beat >= 2 ? t("copied") : t("chat")}
          </span>
        </div>
      </div>
    </Card>
  );
}

// --- facts -------------------------------------------------------------------------

function Facts() {
  const t = useTranslations("CompanionLanding.inGame");
  const items = t.raw("facts") as { title: string; text: string }[];
  const icons = [CursorClick, Stack, EyeSlash, MonitorPlay];
  return (
    <ul className="grid gap-x-6 gap-y-7 pt-6 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item, index) => {
        const FactIcon = icons[index] ?? CursorClick;
        return (
          <li key={item.title} className="flex flex-col gap-1.5">
            <FactIcon
              size={24}
              weight="duotone"
              aria-hidden="true"
              className="mb-1 text-brand-text"
            />
            <h3 className="text-[16px] font-semibold text-ink">{item.title}</h3>
            <p className="text-[15px] leading-relaxed text-ink-3">
              {item.text}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
