"use client";

import {
  ArrowRight,
  Broadcast,
  CaretDown,
  Check,
  Coins,
  Copy,
  CornersOut,
  ImageSquare,
  Lightning,
  Palette,
  Stack,
  Target,
  Trophy,
  UserFocus,
} from "@phosphor-icons/react";
import { MotionConfig, motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { AlertCard } from "@/components/overlay/alert-layer";
import { GameScene } from "@/components/overlay/game-scene";
import {
  OVERLAY_HEIGHT,
  OVERLAY_WIDTH,
  type OverlayData,
  OverlayScene,
} from "@/components/overlay/overlay-scene";
import {
  DEFAULT_LAYOUT,
  type OverlayColor,
  type OverlayLayout,
} from "@/domains/overlay";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
const DISPLAY = { fontVariationSettings: "'SOFT' 100, 'opsz' 144" };
const VIEWPORT = { once: true, margin: "0px 0px -12% 0px" } as const;
const STUDIO = "/streamers/studio";

/** The demo streamer: the character in the background clip, so the page needs no data. */
const SAMPLE: Omit<OverlayData, "style" | "color" | "opacity" | "blocks"> = {
  name: "Gui",
  vocation: "Master Sorcerer",
  world: "Descubra",
  avatarUrl: null,
  frameTier: "veterano",
  level: 1369,
  percentToNext: 83,
  lastDayXp: 77_830_000,
  goal: { level: 1400, remainingLevels: 31, progress: 69, days: 69 },
  latestAchievement: { id: "a_grande_conta", tier: "veterano" },
  personalRecord: { xp: 407_550_000, date: "2026-10-12" },
  lastHunt: {
    name: "Unhallowed Crypt",
    minutes: 95,
    xp: 23_400_000,
    xpPerHour: 14_780_000,
    profit: 1_420_000,
    profitPerHour: 896_000,
    savedAt: "2026-11-03T21:00:00.000Z",
  },
};

const DEMO_LAYOUT: OverlayLayout = {
  ...DEFAULT_LAYOUT,
  lastHunt: { on: true, size: "s", corner: "tl" },
};

const DEMO_SURFACES = ["glass", "solid", "minimal"] as const;
const DEMO_COLORS: OverlayColor[] = ["vocation", "brand", "gold", "#ff6fae"];
const DEMO_ALERTS = ["LEVEL_UP", "BOSS_DEFEATED", "ACHIEVEMENT"] as const;
const DEMO_ALERT_NAMES: Record<(typeof DEMO_ALERTS)[number], string | null> = {
  LEVEL_UP: "Level 1370",
  BOSS_DEFEATED: "Ferumbras",
  ACHIEVEMENT: "Alumni",
};

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  subtitle,
  id,
  align = "left",
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  id: string;
  align?: "left" | "center";
}) {
  return (
    <Reveal
      className={cn(
        "flex max-w-[720px] flex-col gap-3",
        align === "center" && "mx-auto items-center text-center",
      )}
    >
      {eyebrow && (
        <span className="text-[13px] font-medium uppercase tracking-[0.12em] text-brand-text">
          {eyebrow}
        </span>
      )}
      <h2
        id={id}
        className="font-display text-[clamp(32px,4.6vw,52px)] font-semibold leading-[1.02] tracking-[-0.025em] text-ink"
        style={DISPLAY}
      >
        {title}
      </h2>
      {subtitle && <p className="text-[17px] text-ink-3">{subtitle}</p>}
    </Reveal>
  );
}

function StudioButton({
  label,
  location,
  className,
}: {
  label: string;
  location: "hero" | "final";
  className?: string;
}) {
  return (
    <Link
      href={STUDIO}
      onClick={() =>
        track("streamers_cta_clicked", { location, target: "studio" })
      }
      className={cn(
        "press inline-flex h-[52px] items-center gap-2.5 rounded-full bg-brand px-6 text-[15px] font-semibold text-[#0D0E10] shadow-[0_8px_32px_-8px_rgba(140,141,255,0.7)] hover:shadow-[0_10px_44px_-6px_rgba(140,141,255,0.85)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        className,
      )}
    >
      {label}
      <ArrowRight size={16} weight="bold" aria-hidden="true" />
    </Link>
  );
}

/** The real overlay scene, scaled to its frame. */
function Stage({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setScale(entry.contentRect.width / OVERLAY_WIDTH),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={frame}
      className="relative aspect-video overflow-hidden rounded-[24px] border border-white/10 shadow-[0_40px_120px_-40px_rgba(140,141,255,0.5)]"
    >
      <GameScene />
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: OVERLAY_WIDTH,
          height: OVERLAY_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * The hero demo: the same overlay OBS shows, with a sample character, the
 * look the visitor picks and a companion alert popping in every few seconds.
 */
function Playground() {
  const t = useTranslations("StreamersLanding.demo");
  const tStudio = useTranslations("Dashboard.Overlay");
  const reduce = useReducedMotion();
  const [surface, setSurface] =
    useState<(typeof DEMO_SURFACES)[number]>("glass");
  const [color, setColor] = useState<OverlayColor>("vocation");
  const [alert, setAlert] = useState(0);
  const [alertOn, setAlertOn] = useState(false);

  useEffect(() => {
    if (reduce) return;
    const timer = setInterval(() => {
      setAlertOn((on) => {
        if (on) setAlert((value) => (value + 1) % DEMO_ALERTS.length);
        return !on;
      });
    }, 3200);
    return () => clearInterval(timer);
  }, [reduce]);

  const type = DEMO_ALERTS[alert];

  return (
    <div className="flex flex-col gap-4">
      <Stage>
        <OverlayScene
          data={{
            ...SAMPLE,
            style: surface,
            color,
            opacity: 85,
            blocks: DEMO_LAYOUT,
          }}
        />
        {alertOn && (
          <AlertCard
            alert={{
              id: `demo-${alert}`,
              type,
              name: DEMO_ALERT_NAMES[type],
              occurredAt: "2026-11-03T21:00:00.000Z",
            }}
          />
        )}
      </Stage>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div
          role="group"
          aria-label={t("surface")}
          className="flex gap-0.5 rounded-full bg-paper-2 p-1 shadow-[var(--shadow)]"
        >
          {DEMO_SURFACES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={surface === value}
              onClick={() => {
                setSurface(value);
                track("streamers_demo_changed", { control: "surface", value });
              }}
              className={cn(
                "h-10 cursor-pointer rounded-full px-4 text-[13px] transition-colors",
                surface === value
                  ? "bg-paper-3 font-medium text-ink"
                  : "text-ink-3 hover:text-ink",
              )}
            >
              {tStudio(`surfaces.${value}`)}
            </button>
          ))}
        </div>
        <div
          role="group"
          aria-label={t("color")}
          className="flex gap-1.5 rounded-full bg-paper-2 p-1.5 shadow-[var(--shadow)]"
        >
          {DEMO_COLORS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={color === value}
              aria-label={
                value.startsWith("#")
                  ? t("customColor")
                  : tStudio(`colors.${value}`)
              }
              onClick={() => {
                setColor(value);
                track("streamers_demo_changed", { control: "color", value });
              }}
              className={cn(
                "size-8 cursor-pointer rounded-full border-2",
                color === value ? "border-ink" : "border-transparent",
              )}
              style={{
                background:
                  value === "vocation"
                    ? "#B48CFF"
                    : value === "brand"
                      ? "#8C8DFF"
                      : value === "gold"
                        ? "#F6D365"
                        : value,
              }}
            />
          ))}
        </div>
      </div>
      <p className="text-center text-[13px] text-ink-3">{t("note")}</p>
    </div>
  );
}

function Hero() {
  const t = useTranslations("StreamersLanding.hero");
  return (
    <section
      aria-labelledby="streamers-hero"
      className="relative isolate flex flex-col gap-10 pb-10 pt-12 lg:pt-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(140,141,255,0.22),transparent)]"
      />
      <div className="mx-auto flex max-w-[820px] flex-col items-center gap-6 text-center">
        <motion.span
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="inline-flex items-center gap-2 rounded-full bg-[#F3E8FF] px-3 py-[5px] text-[13px] text-[#7E2FA3] dark:bg-[#2A1A3A] dark:text-[#D2AEFF]"
        >
          <Broadcast size={14} weight="bold" aria-hidden="true" />
          {t("eyebrow")}
        </motion.span>
        <motion.h1
          id="streamers-hero"
          initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}
          className="font-display text-[clamp(44px,6.4vw,84px)] font-semibold leading-[0.95] tracking-[-0.035em] text-ink"
          style={DISPLAY}
        >
          {t("title")}{" "}
          <span className="text-brand-text">{t("titleAccent")}</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.3 }}
          className="max-w-[600px] text-[18px] leading-relaxed text-ink-3"
        >
          {t("subtitle")}
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.42 }}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <StudioButton label={t("cta")} location="hero" />
          <a
            href="#modes"
            className="press inline-flex h-[52px] items-center gap-2 rounded-full border border-border-strong px-5 text-[15px] font-medium text-ink hover:bg-paper-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {t("secondary")}
          </a>
        </motion.div>
        <p className="text-[13px] text-ink-3">{t("note")}</p>
      </div>
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: EASE, delay: 0.35 }}
      >
        <Playground />
      </motion.div>
    </section>
  );
}

/** Without installing anything vs. with the companion running. */
function Modes() {
  const t = useTranslations("StreamersLanding.modes");
  const web = t.raw("web.items") as string[];
  const live = t.raw("live.items") as string[];
  return (
    <section
      id="modes"
      aria-labelledby="streamers-modes"
      className="flex scroll-mt-24 flex-col gap-8 py-16"
    >
      <SectionHeading
        id="streamers-modes"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <div className="grid gap-4 md:grid-cols-[1fr_1.15fr]">
        <Reveal className="flex flex-col gap-5 rounded-[28px] border border-border bg-paper-2 p-7">
          <span className="text-[14px] font-medium text-ink-3">
            {t("web.label")}
          </span>
          <h3
            className="font-display text-[28px] font-semibold leading-tight text-ink"
            style={DISPLAY}
          >
            {t("web.title")}
          </h3>
          <ul className="flex flex-col gap-3">
            {web.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 text-[15px] text-ink-2"
              >
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-paper-3 text-ink-3">
                  <Check size={12} weight="bold" aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-auto text-[13px] text-ink-3">{t("web.footer")}</p>
        </Reveal>
        <Reveal
          delay={0.12}
          className="relative flex flex-col gap-5 overflow-hidden rounded-[28px] border border-brand/30 bg-brand-tint p-7"
        >
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-24 size-72 rounded-full bg-[radial-gradient(closest-side,rgba(140,141,255,0.4),transparent)]"
          />
          <span className="relative inline-flex items-center gap-2 text-[14px] font-medium text-brand-text">
            <Lightning size={16} weight="fill" aria-hidden="true" />
            {t("live.label")}
          </span>
          <h3
            className="relative font-display text-[28px] font-semibold leading-tight text-ink"
            style={DISPLAY}
          >
            {t("live.title")}
          </h3>
          <ul className="relative flex flex-col gap-3">
            {live.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 text-[15px] text-ink"
              >
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-[#0D0E10]">
                  <Check size={12} weight="bold" aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>
          <Link
            href="/companion"
            onClick={() =>
              track("streamers_cta_clicked", {
                location: "modes",
                target: "companion",
              })
            }
            className="relative mt-auto inline-flex items-center gap-1.5 self-start text-[14px] font-medium text-brand-text hover:underline"
          >
            {t("live.link")}
            <ArrowRight size={14} weight="bold" aria-hidden="true" />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

const FEATURE_ICONS = {
  blocks: Stack,
  corners: CornersOut,
  color: Palette,
  goal: Target,
  hunt: Coins,
  achievement: Trophy,
  scenes: UserFocus,
  kit: ImageSquare,
} as const;

function Features() {
  const t = useTranslations("StreamersLanding.features");
  const keys = Object.keys(FEATURE_ICONS) as (keyof typeof FEATURE_ICONS)[];
  return (
    <section
      aria-labelledby="streamers-features"
      className="flex flex-col gap-10 py-16"
    >
      <SectionHeading
        id="streamers-features"
        eyebrow={t("eyebrow")}
        title={t("title")}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {keys.map((key, index) => {
          const Icon = FEATURE_ICONS[key];
          return (
            <Reveal
              key={key}
              delay={(index % 4) * 0.06}
              className="flex flex-col gap-3 rounded-[28px] border border-border bg-paper-2 p-6"
            >
              <span className="flex size-11 items-center justify-center rounded-[14px] bg-brand-tint text-brand-text">
                <Icon size={22} weight="duotone" aria-hidden="true" />
              </span>
              <h3 className="text-[17px] font-semibold text-ink">
                {t(`items.${key}.title`)}
              </h3>
              <p className="text-[14px] leading-relaxed text-ink-3">
                {t(`items.${key}.text`)}
              </p>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function Steps() {
  const t = useTranslations("StreamersLanding.steps");
  const items = t.raw("items") as { title: string; text: string }[];
  return (
    <section
      aria-labelledby="streamers-steps"
      className="flex flex-col gap-10 py-16"
    >
      <SectionHeading
        id="streamers-steps"
        eyebrow={t("eyebrow")}
        title={t("title")}
      />
      <ol className="relative grid gap-8 md:grid-cols-3 md:gap-6">
        <div
          aria-hidden="true"
          className="absolute left-6 right-6 top-6 hidden h-px bg-border md:block"
        />
        {items.map((item, index) => (
          <Reveal key={item.title} delay={index * 0.12} className="relative">
            <li className="flex flex-col gap-3">
              <span className="relative flex size-12 items-center justify-center rounded-full border border-brand/40 bg-paper font-mono text-[15px] font-medium text-brand-text">
                {index === 1 ? (
                  <Copy size={18} aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              <h3 className="text-[19px] font-semibold text-ink">
                {item.title}
              </h3>
              <p className="text-[15px] leading-relaxed text-ink-3">
                {item.text}
              </p>
            </li>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

function Faq() {
  const t = useTranslations("StreamersLanding.faq");
  const items = t.raw("items") as { q: string; a: string }[];
  return (
    <section
      aria-labelledby="streamers-faq"
      className="flex flex-col gap-10 py-16"
    >
      <SectionHeading id="streamers-faq" title={t("title")} />
      <div className="grid gap-2 lg:grid-cols-2 lg:gap-x-6">
        {items.map((item, index) => (
          <Reveal key={item.q} delay={(index % 2) * 0.05}>
            <details className="group rounded-[20px] border border-border bg-paper-2 open:bg-paper-3">
              <summary className="flex cursor-pointer list-none items-center gap-4 px-6 py-5 text-[16px] font-medium text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{item.q}</span>
                <CaretDown
                  size={18}
                  aria-hidden="true"
                  className="shrink-0 text-ink-3 transition-transform duration-300 group-open:rotate-180"
                />
              </summary>
              <p className="px-6 pb-6 text-[15px] leading-relaxed text-ink-3">
                {item.a}
              </p>
            </details>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  const t = useTranslations("StreamersLanding.cta");
  return (
    <section aria-labelledby="streamers-cta" className="py-16">
      <Reveal className="relative isolate flex flex-col items-center gap-6 overflow-hidden rounded-[36px] border border-white/10 bg-[#0D0E10] px-6 py-20 text-center">
        <div
          aria-hidden="true"
          className="absolute -bottom-40 left-1/2 -z-10 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(140,141,255,0.35),transparent)]"
        />
        <Broadcast
          size={44}
          weight="duotone"
          className="text-[#A9AAFF]"
          aria-hidden="true"
        />
        <h2
          id="streamers-cta"
          className="max-w-[760px] font-display text-[clamp(34px,5vw,60px)] font-semibold leading-[1.04] tracking-[-0.02em] text-[#F2F2EF]"
          style={DISPLAY}
        >
          {t("title")}
        </h2>
        <p className="max-w-[480px] text-[17px] text-[#9A9DA5]">
          {t("subtitle")}
        </p>
        <StudioButton label={t("button")} location="final" />
      </Reveal>
    </section>
  );
}

export default function StreamersLandingView() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col px-4 pb-16 sm:px-8">
        <Hero />
        <Modes />
        <Features />
        <Steps />
        <Faq />
        <FinalCta />
      </div>
    </MotionConfig>
  );
}
