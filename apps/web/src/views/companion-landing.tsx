"use client";

import {
  ArrowUp,
  BookOpen,
  Broadcast,
  CaretDown,
  Check,
  ClockCounterClockwise,
  Coins,
  ListBullets,
  Play,
  Scan,
  ShieldCheck,
  Skull,
  SlidersHorizontal,
  Sparkle,
  Trophy,
  UserCircleCheck,
  UsersThree,
  WindowsLogo,
  X,
} from "@phosphor-icons/react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { InGameShowcase } from "@/components/companion/in-game-showcase";
import { CountUp } from "@/components/shared/count-up";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
const DISPLAY = { fontVariationSettings: "'SOFT' 100, 'opsz' 144" };
const VIEWPORT = { once: true, margin: "0px 0px -12% 0px" } as const;

type Props = {
  downloadUrl: string;
  version: string;
  size: string;
  video: { src: string; poster: string };
};

function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="11" fill="#8C8DFF" />
      <g transform="translate(7 7) scale(0.9167)">
        <path
          d="M6.5 20.5V4.5h5.8a4 4 0 0 1 0 8H6.5 M11.8 12.5l4.4 8"
          fill="none"
          stroke="#0D0E10"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M19.5 1.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"
          fill="#0D0E10"
        />
      </g>
    </svg>
  );
}

/** Fades and lifts its content in the first time it scrolls into view. */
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

function DownloadButton({
  href,
  label,
  location,
  className,
}: {
  href: string;
  label: string;
  location: "hero" | "final";
  className?: string;
}) {
  return (
    <a
      href={href}
      onClick={() => track("companion_download_clicked", { location })}
      className={cn(
        "press group inline-flex h-[52px] items-center gap-2.5 rounded-full bg-brand px-6 text-[15px] font-semibold text-[#0D0E10] shadow-[0_8px_32px_-8px_rgba(140,141,255,0.7)] hover:shadow-[0_10px_44px_-6px_rgba(140,141,255,0.85)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        className,
      )}
    >
      <WindowsLogo size={18} weight="fill" aria-hidden="true" />
      {label}
    </a>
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

// --- hero ----------------------------------------------------------------

const LIVE_EVENTS = [
  { key: "levelUp", detail: "Level 1369", Icon: ArrowUp },
  { key: "achievement", detail: "Alumni", Icon: Trophy },
  { key: "boss", detail: "Ferumbras", Icon: Skull },
  { key: "bestiary", detail: "Dragon Lord", Icon: BookOpen },
  { key: "skill", detail: "Magic level 112", Icon: Sparkle },
] as const;

/** A stream overlay mock where new events keep arriving on top. */
function LiveStack() {
  const t = useTranslations("CompanionLanding");
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const timer = setInterval(() => setTick((value) => value + 1), 2400);
    return () => clearInterval(timer);
  }, [reduce]);

  const visible = [0, 1, 2].map(
    (offset) => (tick + LIVE_EVENTS.length - offset) % LIVE_EVENTS.length,
  );

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="absolute -inset-10 rounded-full bg-[radial-gradient(closest-side,rgba(140,141,255,0.35),transparent)] blur-2xl"
      />
      <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0D0E10] p-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.7)]">
        <div className="mb-4 flex items-center gap-2 text-[13px] text-[#9A9DA5]">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#FF8A80] opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2 rounded-full bg-[#FF8A80]" />
          </span>
          {t("hero.live")}
          <span className="ml-auto font-mono text-[11px]">OBS</span>
        </div>
        <ul className="flex h-[252px] flex-col gap-3" aria-live="off">
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((index, position) => {
              const { key, detail, Icon } = LIVE_EVENTS[index];
              return (
                <motion.li
                  key={`${index}-${tick - position}`}
                  layout
                  initial={{ opacity: 0, y: -24, scale: 0.96 }}
                  animate={{
                    opacity: 1 - position * 0.28,
                    y: 0,
                    scale: 1 - position * 0.03,
                  }}
                  exit={{ opacity: 0, y: 24, scale: 0.94 }}
                  transition={{ type: "spring", stiffness: 260, damping: 26 }}
                  className="flex items-center gap-3.5 rounded-[18px] border border-white/[0.06] bg-[#16171A] px-4 py-3.5"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#1E1F38] text-[#A9AAFF]">
                    <Icon size={20} weight="bold" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] text-[#9A9DA5]">
                      {t(`events.${key}`)}
                    </span>
                    <span className="block truncate text-[16px] font-semibold text-[#F2F2EF]">
                      {detail}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-[#9A9DA5]">
                    {t("hero.now")}
                  </span>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </div>
    </div>
  );
}

function Hero({ downloadUrl }: { downloadUrl: string }) {
  const t = useTranslations("CompanionLanding.hero");
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const glowY = useTransform(scrollYProgress, [0, 1], [0, 160]);
  const stackY = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const words = `${t("title")} ${t("titleAccent")}`.split(" ");
  const accentFrom = t("title").split(" ").length;

  return (
    <section
      ref={ref}
      aria-labelledby="companion-hero"
      className="relative isolate grid items-center gap-12 pb-10 pt-12 lg:grid-cols-[1.4fr_1fr] lg:pt-20"
    >
      <motion.div
        aria-hidden="true"
        style={{ y: glowY }}
        className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(140,141,255,0.22),transparent)]"
      />
      <div className="flex flex-col items-start gap-6">
        <motion.span
          initial={{ opacity: 1, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-paper-2 px-3 py-[5px] text-[13px] text-ink-3"
        >
          <Mark size={16} />
          {t("eyebrow")}
        </motion.span>
        <h1
          id="companion-hero"
          className="font-display text-[clamp(46px,6.2vw,80px)] font-semibold leading-[0.95] tracking-[-0.035em] text-ink"
          style={DISPLAY}
        >
          {words.map((word, index) => (
            <Fragment key={`${word}-${index}`}>
              {/* The accent sentence always starts on its own line. */}
              {index === accentFrom && <br />}
              <motion.span
                initial={{ opacity: 1, y: "0.4em", filter: "blur(8px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{
                  duration: 0.8,
                  ease: EASE,
                  delay: 0.1 + index * 0.07,
                }}
                className={cn(
                  "inline-block",
                  index >= accentFrom && "text-brand-text",
                )}
              >
                {word}
              </motion.span>{" "}
            </Fragment>
          ))}
        </h1>
        <motion.p
          initial={{ opacity: 1, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}
          className="max-w-[560px] text-[18px] leading-relaxed text-ink-3"
        >
          {t("subtitle")}
        </motion.p>
        <motion.div
          initial={{ opacity: 1, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.62 }}
          className="flex flex-wrap items-center gap-3"
        >
          <DownloadButton
            href={downloadUrl}
            label={t("download")}
            location="hero"
          />
          <a
            href="#video"
            className="press inline-flex h-[52px] items-center gap-2 rounded-full border border-border-strong px-5 text-[15px] font-medium text-ink hover:bg-paper-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Play size={16} weight="fill" aria-hidden="true" />
            {t("watch")}
          </a>
        </motion.div>
        <motion.p
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.8 }}
          className="text-[13px] text-ink-3"
        >
          {t("note")}
        </motion.p>
      </div>
      <motion.div
        style={{ y: stackY }}
        initial={{ opacity: 1, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: EASE, delay: 0.35 }}
        className="mx-auto w-full max-w-[460px]"
      >
        <LiveStack />
      </motion.div>
    </section>
  );
}

// --- over the game ---------------------------------------------------------

function InGame() {
  const t = useTranslations("CompanionLanding.inGame");
  return (
    <section
      id="mirrors"
      aria-labelledby="companion-in-game"
      className="flex scroll-mt-24 flex-col gap-10 py-16"
    >
      <SectionHeading
        id="companion-in-game"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <InGameShowcase />
    </section>
  );
}

// --- video ---------------------------------------------------------------

function VideoSection({ video }: { video: Props["video"] }) {
  const t = useTranslations("CompanionLanding.video");
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  // A missing file or an unsupported codec rejects play(); say so instead
  // of leaving an unhandled error and a dead button.
  const [unavailable, setUnavailable] = useState(false);
  const play = () => {
    ref.current?.play().catch(() => setUnavailable(true));
  };
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start end", "center center"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [0.9, 1]);

  return (
    <section
      ref={section}
      id="video"
      aria-labelledby="companion-video"
      className="flex scroll-mt-24 flex-col gap-8 py-16"
    >
      <SectionHeading
        id="companion-video"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
        align="center"
      />
      <motion.div
        style={{ scale }}
        className="relative overflow-hidden rounded-[32px] border border-white/10 bg-[#0D0E10] shadow-[0_40px_120px_-40px_rgba(140,141,255,0.45)]"
      >
        {/* biome-ignore lint/a11y/useMediaCaption: the video has music only, no speech; every line on screen is also on this page. */}
        <video
          ref={ref}
          className="aspect-video w-full"
          src={video.src}
          poster={video.poster}
          controls={playing}
          preload="none"
          playsInline
          onPlay={() => setPlaying(true)}
          onError={() => setUnavailable(true)}
          onEnded={() => setPlaying(false)}
        />
        <AnimatePresence>
          {unavailable ? (
            <motion.p
              key="unavailable"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 flex items-center justify-center px-6 text-center text-[15px] text-[#9A9DA5]"
            >
              {t("unavailable")}
            </motion.p>
          ) : (
            !playing && (
              <motion.button
                key="play"
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={play}
                aria-label={t("play")}
                className="group absolute inset-0 flex items-center justify-center bg-[radial-gradient(closest-side,rgba(13,14,16,0.15),rgba(13,14,16,0.55))] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-brand"
              >
                <span className="flex size-20 items-center justify-center rounded-full bg-brand text-[#0D0E10] shadow-[0_0_0_12px_rgba(140,141,255,0.18)] transition-transform duration-300 group-hover:scale-110">
                  <Play size={30} weight="fill" aria-hidden="true" />
                </span>
              </motion.button>
            )
          )}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}

// --- before / after ------------------------------------------------------

function Compare() {
  const t = useTranslations("CompanionLanding.compare");
  const without = t.raw("withoutItems") as string[];
  const withItems = t.raw("withItems") as string[];

  return (
    <section
      aria-labelledby="companion-compare"
      className="flex flex-col gap-8 py-16"
    >
      <SectionHeading id="companion-compare" title={t("title")} />
      <div className="grid gap-4 md:grid-cols-[1fr_1.15fr]">
        <Reveal className="flex flex-col gap-5 rounded-[28px] border border-border bg-paper-2 p-7">
          <span className="text-[14px] font-medium text-ink-3">
            {t("without")}
          </span>
          <ul className="flex flex-col gap-3.5">
            {without.map((item, index) => (
              <li
                key={item}
                className="flex items-center gap-3 text-[16px] text-ink-3"
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-paper-3 text-ink-3">
                  <X size={12} weight="bold" aria-hidden="true" />
                </span>
                <span className="relative">
                  {item}
                  <motion.span
                    aria-hidden="true"
                    initial={{ scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={VIEWPORT}
                    transition={{
                      duration: 0.6,
                      ease: EASE,
                      delay: 0.4 + index * 0.25,
                    }}
                    className="absolute left-0 top-1/2 h-[1.5px] w-full origin-left bg-ink-3"
                  />
                </span>
              </li>
            ))}
          </ul>
          <p
            className="mt-auto font-display text-[22px] font-semibold text-ink-3"
            style={DISPLAY}
          >
            {t("withoutFooter")}
          </p>
        </Reveal>
        <Reveal
          delay={0.12}
          className="relative flex flex-col gap-5 overflow-hidden rounded-[28px] border border-brand/30 bg-brand-tint p-7"
        >
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-24 size-72 rounded-full bg-[radial-gradient(closest-side,rgba(140,141,255,0.4),transparent)]"
          />
          <span className="relative text-[14px] font-medium text-brand-text">
            {t("with")}
          </span>
          <div className="relative flex items-end gap-3">
            <motion.span
              initial={{ opacity: 0, scale: 0.6 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={VIEWPORT}
              transition={{
                type: "spring",
                stiffness: 180,
                damping: 14,
                delay: 0.3,
              }}
              className="font-display text-[96px] font-semibold leading-[0.8] tracking-[-0.04em] text-ink"
              style={DISPLAY}
            >
              {t("stat")}
            </motion.span>
            <span className="pb-2 text-[16px] text-ink-3">
              {t("statLabel")}
            </span>
          </div>
          <ul className="relative flex flex-col gap-3.5">
            {withItems.map((item) => (
              <li
                key={item}
                className="flex items-center gap-3 text-[16px] text-ink"
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-[#0D0E10]">
                  <Check size={12} weight="bold" aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

// --- steps -----------------------------------------------------------------

function Steps() {
  const t = useTranslations("CompanionLanding.steps");
  const items = t.raw("items") as { title: string; text: string }[];
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 85%", "end 55%"],
  });

  return (
    <section
      aria-labelledby="companion-steps"
      className="flex flex-col gap-10 py-16"
    >
      <SectionHeading
        id="companion-steps"
        eyebrow={t("eyebrow")}
        title={t("title")}
      />
      <ol ref={ref} className="relative grid gap-8 md:grid-cols-3 md:gap-6">
        <div
          aria-hidden="true"
          className="absolute left-6 right-6 top-6 hidden h-px bg-border md:block"
        />
        <motion.div
          aria-hidden="true"
          style={{ scaleX: scrollYProgress }}
          className="absolute left-6 right-6 top-6 hidden h-px origin-left bg-brand md:block"
        />
        {items.map((item, index) => (
          <Reveal
            key={item.title}
            delay={index * 0.12}
            className="relative flex flex-col gap-3"
          >
            <li className="flex flex-col gap-3">
              <span className="relative flex size-12 items-center justify-center rounded-full border border-brand/40 bg-paper font-mono text-[15px] font-medium text-brand-text">
                {index + 1}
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

// --- features bento ----------------------------------------------------------

function FeatureCard({
  icon,
  title,
  text,
  children,
  className,
  delay = 0,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <Reveal delay={delay} className={cn("min-w-0", className)}>
      <motion.article
        whileHover={{ y: -4 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        className="flex h-full flex-col overflow-hidden rounded-[28px] border border-white/[0.07] bg-[#0D0E10] text-[#F2F2EF]"
      >
        <div className="relative flex min-h-[200px] flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(120%_90%_at_50%_0%,#1E1F38_0%,#0D0E10_70%)] p-6">
          {children}
        </div>
        <div className="flex flex-col gap-1.5 border-t border-white/[0.06] p-6">
          <h3 className="flex items-center gap-2 text-[17px] font-semibold">
            <span className="text-[#A9AAFF]">{icon}</span>
            {title}
          </h3>
          <p className="text-[14px] leading-relaxed text-[#9A9DA5]">{text}</p>
        </div>
      </motion.article>
    </Reveal>
  );
}

function TimelineMini() {
  const t = useTranslations("CompanionLanding.events");
  const rows = [
    { label: t("achievement"), detail: "Alumni", time: "21:12", Icon: Trophy },
    { label: t("levelUp"), detail: "1369", time: "20:47", Icon: ArrowUp },
    { label: t("boss"), detail: "Ferumbras", time: "19:03", Icon: Skull },
    {
      label: t("bestiary"),
      detail: "Dragon Lord",
      time: "18:20",
      Icon: BookOpen,
    },
  ];
  return (
    <ul className="flex w-full max-w-[420px] flex-col gap-2">
      {rows.map(({ label, detail, time, Icon }, index) => (
        <motion.li
          key={label}
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.6, ease: EASE, delay: 0.2 + index * 0.12 }}
          className="flex items-center gap-3 rounded-[14px] bg-white/[0.04] px-3.5 py-2.5"
        >
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-[#1E1F38] text-[#A9AAFF]">
            <Icon size={15} weight="bold" aria-hidden="true" />
          </span>
          <span className="text-[13px] font-medium">{label}</span>
          <span className="truncate text-[13px] text-[#9A9DA5]">{detail}</span>
          <span className="ml-auto font-mono text-[11px] text-[#9A9DA5]">
            {time}
          </span>
        </motion.li>
      ))}
    </ul>
  );
}

function OverlayMini() {
  const t = useTranslations("CompanionLanding.features.overlay");
  const reduce = useReducedMotion();
  return (
    <div className="relative aspect-video w-full max-w-[380px] overflow-hidden rounded-[16px] border border-white/10 bg-[linear-gradient(160deg,#2a3b2a_0%,#1b2a3a_45%,#0f1420_100%)]">
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(transparent,rgba(0,0,0,0.5))]" />
      <span className="absolute left-3 top-3 rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-white/80">
        LIVE
      </span>
      <motion.div
        initial={{ y: -60, opacity: 0 }}
        animate={
          reduce
            ? { y: 0, opacity: 1 }
            : { y: [-60, 0, 0, -60], opacity: [0, 1, 1, 0] }
        }
        transition={
          reduce
            ? { duration: 0 }
            : {
                duration: 4,
                times: [0, 0.12, 0.82, 1],
                repeat: Number.POSITIVE_INFINITY,
                repeatDelay: 0.6,
              }
        }
        className="absolute inset-x-6 top-6 flex items-center gap-2.5 rounded-[12px] border border-[#8C8DFF]/40 bg-[#0D0E10]/90 px-3 py-2 backdrop-blur"
      >
        <span className="flex size-7 items-center justify-center rounded-[8px] bg-[#8C8DFF] text-[#0D0E10]">
          <ArrowUp size={14} weight="bold" aria-hidden="true" />
        </span>
        <span className="flex flex-col">
          <span className="text-[12px] font-semibold">{t("banner")}</span>
          <span className="font-mono text-[10px] text-[#9A9DA5]">
            Level 1369
          </span>
        </span>
      </motion.div>
    </div>
  );
}

function PartyMini() {
  const t = useTranslations("CompanionLanding.features.party");
  const lines = [
    "Session data: From 2026-10-28, 19:58",
    "Session: 01:42h",
    "Loot Type: Market",
    "Balance: 2,316,190",
    "Gui (Leader)",
  ];
  return (
    <div className="relative w-full max-w-[300px] rounded-[14px] bg-white/[0.04] p-4 font-mono text-[11px] leading-[1.7] text-[#9A9DA5]">
      {lines.map((line, index) => (
        <motion.div
          key={line}
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={VIEWPORT}
          transition={{ delay: 0.2 + index * 0.1 }}
        >
          {line}
        </motion.div>
      ))}
      <motion.span
        initial={{ opacity: 0, scale: 0.8, y: 8 }}
        whileInView={{ opacity: 1, scale: 1, y: 0 }}
        viewport={VIEWPORT}
        transition={{ type: "spring", stiffness: 260, damping: 18, delay: 1 }}
        className="absolute -bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[#7FE3AC] px-3 py-1 font-sans text-[12px] font-semibold text-[#0D0E10]"
      >
        <Check size={12} weight="bold" aria-hidden="true" />
        {t("saved")}
      </motion.span>
    </div>
  );
}

function ProfitMini() {
  const t = useTranslations("CompanionLanding.features.profit");
  const locale = useLocale();
  const format = (value: number) => Math.round(value).toLocaleString(locale);
  return (
    <div className="flex w-full max-w-[280px] flex-col gap-3 rounded-[16px] bg-white/[0.04] p-5">
      <span className="text-[12px] text-[#9A9DA5]">Local Knight · 1h15</span>
      <span className="text-[12px] text-[#9A9DA5]">{t("balance")}</span>
      <CountUp
        value={1_228_200}
        format={format}
        className="font-mono text-[30px] font-medium text-[#7FE3AC]"
      />
    </div>
  );
}

function HistoryMini() {
  const t = useTranslations("CompanionLanding.features.history");
  const locale = useLocale();
  return (
    <div className="flex w-full max-w-[280px] flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <CountUp
          value={1284}
          format={(value) => Math.round(value).toLocaleString(locale)}
          duration={1.6}
          className="font-mono text-[30px] font-medium"
        />
        <span className="text-[13px] text-[#9A9DA5]">{t("found")}</span>
      </div>
      {/* The track triggers the fill: a bar that starts at zero width is
          not reliably seen by the viewport observer. */}
      <motion.div
        initial="empty"
        whileInView="full"
        viewport={VIEWPORT}
        className="h-2 overflow-hidden rounded-full bg-white/[0.08]"
      >
        <motion.div
          variants={{ empty: { scaleX: 0 }, full: { scaleX: 1 } }}
          transition={{ duration: 1.6, ease: EASE, delay: 0.2 }}
          className="h-full origin-left rounded-full bg-[#8C8DFF]"
        />
      </motion.div>
    </div>
  );
}

function OcrMini() {
  const reduce = useReducedMotion();
  return (
    <div className="relative w-full max-w-[640px] overflow-hidden rounded-[14px] border border-white/10 bg-[#16171A] px-5 py-6">
      <p className="font-mono text-[clamp(12px,1.6vw,15px)] text-[#F2F2EF]/80">
        Congratulations! You earned the achievement{" "}
        <motion.span
          initial={{
            backgroundColor: "rgba(140,141,255,0)",
            color: "rgba(242,242,239,0.8)",
          }}
          whileInView={{
            backgroundColor: "rgba(140,141,255,0.25)",
            color: "#A9AAFF",
          }}
          viewport={VIEWPORT}
          transition={{ delay: 1.2, duration: 0.4 }}
          className="rounded px-1"
        >
          "Alumni"
        </motion.span>
        {"."}
      </p>
      {!reduce && (
        <motion.div
          aria-hidden="true"
          initial={{ left: "-10%" }}
          animate={{ left: "110%" }}
          transition={{
            duration: 2.4,
            repeat: Number.POSITIVE_INFINITY,
            repeatDelay: 1.2,
            ease: "easeInOut",
          }}
          className="absolute inset-y-0 w-16 bg-[linear-gradient(90deg,transparent,rgba(140,141,255,0.35),transparent)]"
        />
      )}
    </div>
  );
}

function Features() {
  const t = useTranslations("CompanionLanding.features");
  return (
    <section
      aria-labelledby="companion-features"
      className="flex flex-col gap-10 py-16"
    >
      <SectionHeading
        id="companion-features"
        eyebrow={t("eyebrow")}
        title={t("title")}
      />
      <div className="grid gap-4 md:grid-cols-6">
        <FeatureCard
          className="md:col-span-3"
          icon={<ListBullets size={18} weight="bold" aria-hidden="true" />}
          title={t("timeline.title")}
          text={t("timeline.text")}
        >
          <TimelineMini />
        </FeatureCard>
        <FeatureCard
          className="md:col-span-3"
          delay={0.08}
          icon={<Broadcast size={18} weight="bold" aria-hidden="true" />}
          title={t("overlay.title")}
          text={t("overlay.text")}
        >
          <OverlayMini />
        </FeatureCard>
        <FeatureCard
          className="md:col-span-2"
          icon={<UsersThree size={18} weight="bold" aria-hidden="true" />}
          title={t("party.title")}
          text={t("party.text")}
        >
          <PartyMini />
        </FeatureCard>
        <FeatureCard
          className="md:col-span-2"
          delay={0.08}
          icon={<Coins size={18} weight="bold" aria-hidden="true" />}
          title={t("profit.title")}
          text={t("profit.text")}
        >
          <ProfitMini />
        </FeatureCard>
        <FeatureCard
          className="md:col-span-2"
          delay={0.16}
          icon={
            <ClockCounterClockwise size={18} weight="bold" aria-hidden="true" />
          }
          title={t("history.title")}
          text={t("history.text")}
        >
          <HistoryMini />
        </FeatureCard>
        <FeatureCard
          className="md:col-span-6"
          icon={<Scan size={18} weight="bold" aria-hidden="true" />}
          title={t("ocr.title")}
          text={t("ocr.text")}
        >
          <OcrMini />
        </FeatureCard>
      </div>
    </section>
  );
}

// --- trust and FAQ -----------------------------------------------------------

function Trust() {
  const t = useTranslations("CompanionLanding.trust");
  const items = t.raw("items") as { title: string; text: string }[];
  const icons = [ShieldCheck, UserCircleCheck, SlidersHorizontal];
  return (
    <section
      aria-labelledby="companion-trust"
      className="flex flex-col gap-10 py-16"
    >
      <SectionHeading
        id="companion-trust"
        eyebrow={t("eyebrow")}
        title={t("title")}
      />
      <div className="grid gap-4 md:grid-cols-3">
        {items.map((item, index) => {
          const Icon = icons[index] ?? ShieldCheck;
          return (
            <Reveal
              key={item.title}
              delay={index * 0.1}
              className="flex flex-col gap-3 rounded-[28px] border border-border bg-paper-2 p-7"
            >
              <span className="flex size-12 items-center justify-center rounded-[14px] bg-brand-tint text-brand-text">
                <Icon size={24} weight="duotone" aria-hidden="true" />
              </span>
              <h3 className="text-[18px] font-semibold text-ink">
                {item.title}
              </h3>
              <p className="text-[15px] leading-relaxed text-ink-3">
                {item.text}
              </p>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function FaqGroup({
  title,
  items,
}: {
  title: string;
  items: { q: string; a: string }[];
}) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-[14px] font-medium uppercase tracking-[0.1em] text-ink-3">
        {title}
      </h3>
      <div className="flex flex-col gap-2">
        {items.map((item, index) => (
          <Reveal key={item.q} delay={index * 0.05}>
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
    </div>
  );
}

function Faq() {
  const t = useTranslations("CompanionLanding.faq");
  return (
    <section
      aria-labelledby="companion-faq"
      className="flex flex-col gap-10 py-16"
    >
      <SectionHeading id="companion-faq" title={t("title")} />
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-6">
        <FaqGroup
          title={t("safetyTitle")}
          items={t.raw("safety") as { q: string; a: string }[]}
        />
        <FaqGroup
          title={t("generalTitle")}
          items={t.raw("general") as { q: string; a: string }[]}
        />
      </div>
    </section>
  );
}

function FinalCta({ downloadUrl, version, size }: Omit<Props, "video">) {
  const t = useTranslations("CompanionLanding");
  return (
    <section aria-labelledby="companion-cta" className="py-16">
      <Reveal className="relative isolate flex flex-col items-center gap-6 overflow-hidden rounded-[36px] border border-white/10 bg-[#0D0E10] px-6 py-20 text-center">
        <div
          aria-hidden="true"
          className="absolute -bottom-40 left-1/2 -z-10 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(140,141,255,0.35),transparent)]"
        />
        <Mark size={48} />
        <h2
          id="companion-cta"
          className="max-w-[760px] font-display text-[clamp(34px,5vw,60px)] font-semibold leading-[1.04] tracking-[-0.02em] text-[#F2F2EF]"
          style={DISPLAY}
        >
          {t("cta.title")}
        </h2>
        <p className="max-w-[480px] text-[17px] text-[#9A9DA5]">
          {t("cta.subtitle")}
        </p>
        <DownloadButton
          href={downloadUrl}
          label={t("hero.download")}
          location="final"
        />
        <p className="text-[13px] text-[#9A9DA5]">
          {t("cta.note", { version, size })}
        </p>
      </Reveal>
    </section>
  );
}

export default function CompanionLandingView({
  downloadUrl,
  version,
  size,
  video,
}: Props) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col px-4 pb-16 sm:px-8">
        <Hero downloadUrl={downloadUrl} />
        <InGame />
        <VideoSection video={video} />
        <Compare />
        <Steps />
        <Features />
        <Trust />
        <Faq />
        <FinalCta downloadUrl={downloadUrl} version={version} size={size} />
      </div>
    </MotionConfig>
  );
}
