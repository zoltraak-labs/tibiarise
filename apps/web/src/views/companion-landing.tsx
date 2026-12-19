"use client";

import {
  ArrowRight,
  CaretDown,
  Check,
  Play,
  WindowsLogo,
  X,
} from "@phosphor-icons/react";
import { LogoIcon } from "@tibiarise/ui";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef, useState } from "react";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
const DISPLAY = { fontVariationSettings: "'SOFT' 100, 'opsz' 144" };
const VIEWPORT = { once: true, margin: "0px 0px -10% 0px" } as const;

type Props = {
  downloadUrl: string;
  version: string;
  size: string;
  video: { src: string; poster: string };
};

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
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

function SigningNote({
  className,
  linkClassName = "underline underline-offset-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
}: {
  className?: string;
  linkClassName?: string;
}) {
  const t = useTranslations("CompanionLanding");
  return (
    <p className={className}>
      {t.rich("signing", {
        policy: (chunks) => (
          <Link href="/code-signing" className={linkClassName}>
            {chunks}
          </Link>
        ),
      })}
    </p>
  );
}

function DownloadButton({
  href,
  label,
  location,
  tone = "ink",
}: {
  href: string;
  label: string;
  location: "hero" | "final";
  tone?: "ink" | "light";
}) {
  return (
    <a
      href={href}
      onClick={() => track("companion_download_clicked", { location })}
      className={cn(
        "press inline-flex h-12 items-center gap-2.5 rounded-full px-6 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        tone === "ink"
          ? "bg-ink text-paper hover:opacity-90"
          : "bg-[#F2F2EF] text-[#0D0E10] hover:bg-white",
      )}
    >
      <WindowsLogo size={18} weight="fill" aria-hidden="true" />
      {label}
    </a>
  );
}

function SectionHead({
  id,
  index,
  eyebrow,
  title,
  subtitle,
}: {
  id: string;
  index: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <Reveal className="flex max-w-[760px] flex-col gap-4">
      <span className="flex items-center gap-3 font-mono text-[12px] uppercase tracking-[0.14em] text-ink-3">
        <span>{index}</span>
        {eyebrow && <span className="h-px w-8 bg-border-strong" />}
        {eyebrow}
      </span>
      <h2
        id={id}
        className="font-display text-[clamp(32px,4.8vw,56px)] font-semibold leading-[1.02] tracking-[-0.028em] text-ink"
        style={DISPLAY}
      >
        {title}
      </h2>
      {subtitle && (
        <p className="max-w-[560px] text-[17px] leading-relaxed text-ink-3">
          {subtitle}
        </p>
      )}
    </Reveal>
  );
}

// --- hero ----------------------------------------------------------------

function VideoFrame({ video }: { video: Props["video"] }) {
  const t = useTranslations("CompanionLanding.video");
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  // A missing file or an unsupported codec rejects play(); say so instead
  // of leaving an unhandled error and a dead button.
  const [unavailable, setUnavailable] = useState(false);

  return (
    <div
      id="video"
      className="relative mx-auto w-full max-w-[1040px] scroll-mt-24 overflow-hidden rounded-[20px] border border-border bg-[#0D0E10] shadow-[0_30px_80px_-40px_rgba(13,14,16,0.45)]"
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
              onClick={() =>
                ref.current?.play().catch(() => setUnavailable(true))
              }
              aria-label={t("play")}
              className="group absolute inset-0 flex items-center justify-center bg-[#0D0E10]/25 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-brand"
            >
              <span className="flex size-[72px] items-center justify-center rounded-full bg-[#F2F2EF] text-[#0D0E10] transition-transform duration-300 group-hover:scale-105">
                <Play size={26} weight="fill" aria-hidden="true" />
              </span>
            </motion.button>
          )
        )}
      </AnimatePresence>
    </div>
  );
}

function Hero({ downloadUrl, video }: Pick<Props, "downloadUrl" | "video">) {
  const t = useTranslations("CompanionLanding.hero");
  return (
    <section
      aria-labelledby="companion-hero"
      className="flex flex-col items-center gap-14 pb-20 pt-14 text-center lg:pt-24"
    >
      <div className="flex flex-col items-center gap-7">
        <span className="flex items-center gap-2 text-[13px] text-ink-3">
          <LogoIcon size={18} />
          {t("eyebrow")}
        </span>
        <h1
          id="companion-hero"
          className="font-display text-[clamp(48px,8vw,108px)] font-semibold leading-[0.92] tracking-[-0.04em] text-ink"
          style={DISPLAY}
        >
          {t("title")}
          <br />
          <span className="text-ink-3">{t("titleAccent")}</span>
        </h1>
        <p className="max-w-[600px] text-[18px] leading-relaxed text-ink-3">
          {t("subtitle")}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <DownloadButton
            href={downloadUrl}
            label={t("download")}
            location="hero"
          />
          <a
            href="#video"
            className="press inline-flex items-center gap-2 text-[15px] font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
          >
            {t("watch")}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
        <p className="text-[13px] text-ink-3">{t("note")}</p>
        <SigningNote className="max-w-[560px] text-[13px] leading-relaxed text-ink-3" />
      </div>
      <VideoFrame video={video} />
    </section>
  );
}

// --- over the game ---------------------------------------------------------

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-8 min-w-8 items-center justify-center rounded-[8px] border border-border-strong bg-paper-2 px-2.5 font-mono text-[13px] text-ink shadow-[0_2px_0_var(--border-strong)]">
      {children}
    </kbd>
  );
}

function InGame() {
  const t = useTranslations("CompanionLanding.inGame");
  const facts = t.raw("facts") as { title: string; text: string }[];

  const rows: {
    key: string;
    title: string;
    text: string;
    detail: ReactNode;
  }[] = [
    {
      key: "mirrors",
      title: t("mirrors.title"),
      text: t("mirrors.text"),
      detail: (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px] text-ink">
          <span className="flex items-center gap-2">
            <span className="font-mono text-ink-3">1</span>
            {t("mirrors.step1")}
          </span>
          <ArrowRight size={14} className="text-ink-3" aria-hidden="true" />
          <span className="flex items-center gap-2">
            <span className="font-mono text-ink-3">2</span>
            {t("mirrors.step2")}
          </span>
        </p>
      ),
    },
    {
      key: "timers",
      title: t("timers.title"),
      text: t("timers.text"),
      detail: (
        <p className="flex flex-wrap items-center gap-3" aria-hidden="true">
          <span className="rounded-[8px] border border-border-strong bg-paper-2 px-3 py-1.5 font-mono text-[13px] text-ink">
            Utito Tempo 10s
          </span>
          <ArrowRight size={14} className="text-ink-3" />
          <Kbd>5</Kbd>
        </p>
      ),
    },
    {
      key: "snap",
      title: t("snap.title"),
      text: t("snap.text"),
      detail: (
        <p className="flex flex-wrap items-center gap-1.5" aria-hidden="true">
          <Kbd>Ctrl</Kbd>
          <Kbd>Shift</Kbd>
          <Kbd>S</Kbd>
        </p>
      ),
    },
  ];

  return (
    <section
      id="mirrors"
      aria-labelledby="companion-in-game"
      className="flex scroll-mt-24 flex-col gap-14 border-t border-border py-24"
    >
      <SectionHead
        id="companion-in-game"
        index="01"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <div className="flex flex-col">
        {rows.map((row, index) => (
          <Reveal
            key={row.key}
            delay={index * 0.05}
            className="grid gap-5 border-t border-border py-9 md:grid-cols-[1fr_1.1fr] md:gap-16"
          >
            <h3
              className="font-display text-[clamp(26px,3vw,36px)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink"
              style={DISPLAY}
            >
              {row.title}
            </h3>
            <div className="flex flex-col gap-5">
              <p className="text-[17px] leading-relaxed text-ink-3">
                {row.text}
              </p>
              {row.detail}
            </div>
          </Reveal>
        ))}
      </div>
      <ul className="grid gap-x-8 gap-y-8 border-t border-border pt-9 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map((fact) => (
          <li key={fact.title} className="flex flex-col gap-1.5">
            <h3 className="text-[15px] font-semibold text-ink">{fact.title}</h3>
            <p className="text-[14px] leading-relaxed text-ink-3">
              {fact.text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

// --- what it does ----------------------------------------------------------

const FEATURE_KEYS = [
  "timeline",
  "overlay",
  "party",
  "profit",
  "history",
  "ocr",
] as const;

function Features() {
  const t = useTranslations("CompanionLanding.features");
  return (
    <section
      aria-labelledby="companion-features"
      className="flex flex-col gap-14 border-t border-border py-24"
    >
      <SectionHead
        id="companion-features"
        index="02"
        eyebrow={t("eyebrow")}
        title={t("title")}
      />
      <ol className="grid border-t border-border md:grid-cols-2 md:gap-x-16">
        {FEATURE_KEYS.map((key, index) => (
          <li key={key} className="border-b border-border py-8">
            <Reveal delay={(index % 2) * 0.06} className="flex gap-6">
              <span className="pt-1 font-mono text-[12px] text-ink-3">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="flex flex-col gap-2">
                <h3 className="text-[19px] font-semibold text-ink">
                  {t(`${key}.title`)}
                </h3>
                <p className="text-[15px] leading-relaxed text-ink-3">
                  {t(`${key}.text`)}
                </p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

// --- steps -----------------------------------------------------------------

function Steps() {
  const t = useTranslations("CompanionLanding.steps");
  const items = t.raw("items") as { title: string; text: string }[];
  return (
    <section
      aria-labelledby="companion-steps"
      className="flex flex-col gap-14 border-t border-border py-24"
    >
      <SectionHead
        id="companion-steps"
        index="03"
        eyebrow={t("eyebrow")}
        title={t("title")}
      />
      <ol className="grid gap-10 md:grid-cols-3 md:gap-12">
        {items.map((item, index) => (
          <li key={item.title}>
            <Reveal delay={index * 0.08} className="flex flex-col gap-3">
              <span className="font-mono text-[13px] text-ink-3">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3
                className="font-display text-[26px] font-semibold leading-tight tracking-[-0.015em] text-ink"
                style={DISPLAY}
              >
                {item.title}
              </h3>
              <p className="text-[15px] leading-relaxed text-ink-3">
                {item.text}
              </p>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

// --- trust -------------------------------------------------------------------

function TrustList({
  title,
  items,
  tone,
  intro,
}: {
  title: string;
  items: string[];
  tone: "yes" | "no";
  intro?: string;
}) {
  const Icon = tone === "yes" ? Check : X;
  return (
    <div className="flex flex-col gap-5">
      <h3 className="text-[13px] font-medium uppercase tracking-[0.12em] text-ink-3">
        {title}
      </h3>
      {intro ? (
        <p className="text-[16px] leading-relaxed text-ink-3">{intro}</p>
      ) : null}
      <ul className="flex flex-col border-b border-border">
        {items.map((item) => (
          <li
            key={item}
            className="flex gap-3.5 border-t border-border py-4 text-[16px] leading-relaxed text-ink"
          >
            <Icon
              size={16}
              weight="bold"
              aria-hidden="true"
              className={cn(
                "mt-[5px] shrink-0",
                tone === "yes" ? "text-brand-text" : "text-ink-3",
              )}
            />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Trust() {
  const t = useTranslations("CompanionLanding.trust");
  return (
    <section
      aria-labelledby="companion-trust"
      className="flex flex-col gap-14 border-t border-border py-24"
    >
      <SectionHead
        id="companion-trust"
        index="04"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("lead")}
      />
      <Reveal className="grid gap-12 md:grid-cols-2 md:gap-16">
        <TrustList
          tone="yes"
          title={t("readsTitle")}
          items={t.raw("reads") as string[]}
        />
        <TrustList
          tone="no"
          title={t("neverTitle")}
          items={t.raw("never") as string[]}
        />
      </Reveal>
      <Reveal>
        <TrustList
          tone="yes"
          title={t("privacyTitle")}
          items={t.raw("privacy") as string[]}
        />
      </Reveal>
      <Reveal>
        <TrustList
          tone="yes"
          title={t("mirrorsTitle")}
          intro={t("mirrorsLead")}
          items={t.raw("mirrors") as string[]}
        />
      </Reveal>
    </section>
  );
}

// --- FAQ ---------------------------------------------------------------------

function FaqGroup({
  title,
  items,
}: {
  title: string;
  items: { q: string; a: string }[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-[13px] font-medium uppercase tracking-[0.12em] text-ink-3">
        {title}
      </h3>
      <div className="flex flex-col border-b border-border">
        {items.map((item) => (
          <details key={item.q} className="group border-t border-border">
            <summary className="flex cursor-pointer list-none items-center gap-4 py-5 text-[17px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
              <span className="flex-1">{item.q}</span>
              <CaretDown
                size={18}
                aria-hidden="true"
                className="shrink-0 text-ink-3 transition-transform duration-300 group-open:rotate-180"
              />
            </summary>
            <p className="max-w-[680px] pb-6 text-[15px] leading-relaxed text-ink-3">
              {item.a}
            </p>
          </details>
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
      className="grid gap-14 border-t border-border py-24 lg:grid-cols-[1fr_1.6fr] lg:gap-20"
    >
      <SectionHead id="companion-faq" index="05" title={t("title")} />
      <Reveal className="flex flex-col gap-12">
        <FaqGroup
          title={t("safetyTitle")}
          items={t.raw("safety") as { q: string; a: string }[]}
        />
        <FaqGroup
          title={t("generalTitle")}
          items={t.raw("general") as { q: string; a: string }[]}
        />
      </Reveal>
    </section>
  );
}

// --- final call --------------------------------------------------------------

function FinalCta({ downloadUrl, version, size }: Omit<Props, "video">) {
  const t = useTranslations("CompanionLanding");
  return (
    <section aria-labelledby="companion-cta" className="py-8">
      <Reveal className="flex flex-col items-center gap-6 rounded-[28px] bg-[#0D0E10] px-6 py-20 text-center">
        <LogoIcon size={44} tone="dark" />
        <h2
          id="companion-cta"
          className="max-w-[720px] font-display text-[clamp(34px,5vw,60px)] font-semibold leading-[1.04] tracking-[-0.025em] text-[#F2F2EF]"
          style={DISPLAY}
        >
          {t("cta.title")}
        </h2>
        <p className="max-w-[460px] text-[17px] text-[#9A9DA5]">
          {t("cta.subtitle")}
        </p>
        <DownloadButton
          href={downloadUrl}
          label={t("hero.download")}
          location="final"
          tone="light"
        />
        <p className="text-[13px] text-[#9A9DA5]">
          {t("cta.note", { version, size })}
        </p>
        <SigningNote
          className="max-w-[560px] text-[13px] leading-relaxed text-[#9A9DA5]"
          linkClassName="underline underline-offset-2 hover:text-[#F2F2EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        />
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
      <div className="mx-auto flex w-full max-w-[1120px] flex-col px-4 pb-16 sm:px-8">
        <Hero downloadUrl={downloadUrl} video={video} />
        <InGame />
        <Features />
        <Steps />
        <Trust />
        <Faq />
        <FinalCta downloadUrl={downloadUrl} version={version} size={size} />
      </div>
    </MotionConfig>
  );
}
