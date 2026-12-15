import type { CSSProperties, ReactNode } from "react";
import type { StoryCard } from "@/domains/retrospectibia";
import { type AppLocale, formatNumber, INTL_LOCALE } from "@/lib/format";

/**
 * The moving picture under each card's number. CSS animations on transform
 * and opacity only (globals.css), so the reduced-motion rule lands them on
 * their final state. All of it is decorative: the copy says the same thing.
 */

const delay = (ms: number, style: CSSProperties = {}): CSSProperties => ({
  ...style,
  animationDelay: `${Math.round(ms)}ms`,
});

/** When the visual starts, after the figure has landed. */
const START = 900;

export function hasVisual(card: StoryCard): boolean {
  return (
    card.id === "months" ||
    card.id === "rank" ||
    card.id === "active-days" ||
    card.id === "streak" ||
    card.id === "levels" ||
    (card.id === "best-day" && card.times !== null && card.times >= 1.5)
  );
}

export function StoryVisual({
  card,
  locale,
  labels,
}: {
  card: StoryCard;
  locale: AppLocale;
  labels: { average: string; best: string; less: string; more: string };
}): ReactNode {
  switch (card.id) {
    case "months":
      return (
        <MonthBars months={card.months} best={card.best} locale={locale} />
      );
    case "best-day":
      return card.times !== null && card.times >= 1.5 ? (
        <DayBars times={card.times} labels={labels} />
      ) : null;
    case "levels":
      return <LevelClimb from={card.from} to={card.to} locale={locale} />;
    case "rank":
      return <Crowd place={card.world.place} total={card.world.total} />;
    case "active-days":
      return <HeatYear heat={card.heat} labels={labels} />;
    case "streak":
      return <Flames days={card.days} />;
    default:
      return null;
  }
}

function MonthBars({
  months,
  best,
  locale,
}: {
  months: (number | null)[];
  best: number;
  locale: AppLocale;
}) {
  const top = Math.max(1, months[best] ?? 1);
  const initial = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    month: "narrow",
    timeZone: "UTC",
  });
  return (
    <div aria-hidden="true" className="flex w-full max-w-[34rem] gap-1.5">
      {months.map((xp, month) => (
        <div
          key={`month-${month + 1}`}
          className="flex flex-1 flex-col items-center gap-2"
        >
          <div className="flex h-[clamp(72px,16vh,140px)] w-full items-end">
            <span
              className={`story-grow-y block w-full origin-bottom rounded-t-lg rounded-b-[3px] ${
                month === best ? "bg-[#0d0e10]" : "bg-[#0d0e10]/30"
              }`}
              style={delay(START + month * 70, {
                height: `${Math.max(3, ((xp ?? 0) / top) * 100)}%`,
                opacity: xp === null ? 0.35 : 1,
              })}
            />
          </div>
          <span className="font-mono text-[11px] font-medium uppercase">
            {initial.format(new Date(Date.UTC(2026, month, 15)))}
          </span>
        </div>
      ))}
    </div>
  );
}

function DayBars({
  times,
  labels,
}: {
  times: number;
  labels: { average: string; best: string };
}) {
  const rows = [
    { label: labels.average, width: Math.max(1.5, 100 / times), strong: false },
    { label: labels.best, width: 100, strong: true },
  ];
  return (
    <div
      aria-hidden="true"
      className="flex w-full max-w-[34rem] flex-col gap-3 text-left"
    >
      {rows.map((row, i) => (
        <div key={row.label}>
          <span className="font-mono text-[12px] font-medium">{row.label}</span>
          <span
            className={`story-grow-x mt-1 block h-7 origin-left rounded-lg ${
              row.strong ? "bg-[#0d0e10]" : "bg-[#0d0e10]/40"
            }`}
            style={delay(START + i * 350, {
              width: `${row.width}%`,
              animationDuration: row.strong ? "1400ms" : "500ms",
            })}
          />
        </div>
      ))}
    </div>
  );
}

function LevelClimb({
  from,
  to,
  locale,
}: {
  from: number;
  to: number;
  locale: AppLocale;
}) {
  const steps = 12;
  return (
    <div aria-hidden="true" className="w-full max-w-[34rem]">
      <div className="flex h-[clamp(72px,16vh,140px)] items-end gap-1">
        {Array.from({ length: steps }, (_, i) => (
          <span
            key={`step-${i + 1}`}
            className="story-grow-y block flex-1 origin-bottom rounded-t-md bg-[#0d0e10]"
            style={delay(START + i * 65, {
              height: `${14 + (86 * (i + 1) ** 1.6) / steps ** 1.6}%`,
              opacity: 0.25 + (0.75 * (i + 1)) / steps,
            })}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[13px] font-medium">
        <span>{formatNumber(from, locale)}</span>
        <span>{formatNumber(to, locale)}</span>
      </div>
    </div>
  );
}

/** A hundred dots, one per percent of the world. The tall one is this character. */
function Crowd({ place, total }: { place: number; total: number }) {
  const own = Math.min(99, Math.floor(((place - 1) / total) * 100));
  return (
    <div
      aria-hidden="true"
      className="grid w-full max-w-[34rem] grid-cols-[repeat(25,minmax(0,1fr))] gap-[clamp(3px,0.7vw,7px)]"
    >
      {Array.from({ length: 100 }, (_, i) => (
        <span
          key={`dot-${i + 1}`}
          className={`block aspect-square rounded-full ${
            i === own
              ? "story-stand-out bg-[#f2f2ef] ring-4 ring-[#0d0e10]"
              : `story-pop ${i < own ? "bg-[#0d0e10]/25" : "bg-[#0d0e10]"}`
          }`}
          // The crowd fills in from the back; the character arrives last.
          style={delay(i === own ? START + 1300 : START + (99 - i) * 11)}
        />
      ))}
    </div>
  );
}

const HEAT: Record<string, string> = {
  ".": "bg-[#0d0e10]/[0.06]",
  "0": "bg-[#0d0e10]/[0.14]",
  "1": "bg-[#0d0e10]/35",
  "2": "bg-[#0d0e10]/55",
  "3": "bg-[#0d0e10]/75",
  "4": "bg-[#0d0e10]",
};

/** 1 January 2026 is a Thursday: four blanks align the weeks to Sunday. */
const LEADING_BLANKS = 4;

function HeatYear({
  heat,
  labels,
}: {
  heat: string;
  labels: { less: string; more: string };
}) {
  const cells = [...Array<string>(LEADING_BLANKS).fill(""), ...heat];
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) =>
    cells.slice(week * 7, week * 7 + 7),
  );
  return (
    <div aria-hidden="true" className="w-full max-w-[46rem]">
      <div className="flex gap-px sm:gap-[3px]">
        {weeks.map((week, i) => (
          <div
            key={`week-${i + 1}`}
            className="story-pop flex flex-1 flex-col gap-px sm:gap-[3px]"
            style={delay(START + i * 24)}
          >
            {week.map((cell, day) => (
              <span
                key={`day-${day + 1}`}
                className={`block aspect-square rounded-[2px] sm:rounded-[3px] ${HEAT[cell] ?? ""}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 font-mono text-[11px] font-medium">
        {labels.less}
        {["1", "2", "3", "4"].map((level) => (
          <span
            key={level}
            className={`block size-2.5 rounded-[2px] ${HEAT[level]}`}
          />
        ))}
        {labels.more}
      </div>
    </div>
  );
}

const FLAME =
  "M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2.4 1-4 2.2-5.2.2 1.6.9 2.6 1.8 3C9.6 8 10.5 4.5 12 2z";

function Flames({ days }: { days: number }) {
  const shown = Math.min(days, 30);
  return (
    <div
      aria-hidden="true"
      className="flex w-full max-w-[34rem] flex-wrap justify-center gap-1"
    >
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={`flame-${i + 1}`}
          className="story-pop block"
          style={delay(START + i * 45)}
        >
          <svg
            viewBox="0 0 24 24"
            className="story-flicker size-[clamp(22px,5vw,34px)] fill-[#0d0e10]"
            style={delay(-((i * 137) % 900))}
          >
            <path d={FLAME} />
          </svg>
        </span>
      ))}
    </div>
  );
}

type Particle = "ember" | "coin" | "spark";

const PARTICLES: Partial<Record<StoryCard["id"], Particle>> = {
  intro: "spark",
  xp: "spark",
  "best-day": "ember",
  streak: "ember",
  profit: "coin",
  badges: "spark",
  "achievement-events": "spark",
  persona: "spark",
};

const SPARK = "M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z";

/** Embers and sparks rise, coins fall. Positions are fixed, never random. */
export function StoryParticles({ id }: { id: StoryCard["id"] }) {
  const kind = PARTICLES[id];
  if (!kind) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden"
    >
      {Array.from({ length: 18 }, (_, i) => {
        const size = 10 + ((i * 7) % 5) * 5;
        return (
          <span
            key={`particle-${i + 1}`}
            className={`absolute block ${
              kind === "coin" ? "story-fall bottom-full" : "story-rise top-full"
            }`}
            style={{
              left: `${(i * 37 + 5) % 100}%`,
              width: size,
              height: size,
              animationDuration: `${5 + ((i * 13) % 5)}s`,
              animationDelay: `${((i * 29) % 50) / 10}s`,
            }}
          >
            {kind === "coin" ? (
              <span className="block size-full rounded-full border-[3px] border-[#0d0e10]/60 bg-[#f2f2ef]/70" />
            ) : kind === "ember" ? (
              <span className="block size-full rounded-full bg-[#0d0e10]/25" />
            ) : (
              <svg viewBox="0 0 12 12" className="size-full fill-[#f2f2ef]/80">
                <path d={SPARK} />
              </svg>
            )}
          </span>
        );
      })}
    </div>
  );
}
