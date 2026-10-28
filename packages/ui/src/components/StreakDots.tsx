import { cn } from "../utils/cn";

export interface StreakDay {
  /** Day of the snapshot. Strings are parsed with `new Date()`. */
  date: Date | string;
  /** Whether the character gained XP that day. */
  active: boolean;
  /** Accessible/tooltip text, e.g. "26/10 · +88.549.234 XP". */
  label?: string;
}

export interface StreakDotsProps {
  /** Oldest first; the design shows 14 days in two rows of seven. */
  days: ReadonlyArray<StreakDay>;
  /** BCP 47 locale for the weekday initials ("pt-BR" → D S T Q Q S S). */
  locale: string;
  /** Time zone used to read the weekday (default: the browser's). */
  timeZone?: string;
  /** Accessible name of the list, e.g. "Últimos 14 dias". */
  "aria-label": string;
  /** Fill of active days. Defaults to the subtree accent. */
  color?: string;
  className?: string;
}

const CHECK = "M2.5 6.2l2.3 2.3 4.7-5";

/**
 * Streak dots (spec §2.5): one circle per day with a check when there was
 * XP, and the weekday initial under it. The last day is highlighted.
 */
export function StreakDots({
  days,
  locale,
  timeZone,
  "aria-label": ariaLabel,
  color = "var(--voc, var(--brand))",
  className,
}: StreakDotsProps) {
  const weekday = new Intl.DateTimeFormat(locale, {
    weekday: "narrow",
    timeZone,
  });
  const fullDate = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone,
  });

  return (
    <ol
      aria-label={ariaLabel}
      className={cn("grid grid-cols-7 gap-2", className)}
    >
      {days.map((day, index) => {
        const date =
          typeof day.date === "string" ? new Date(day.date) : day.date;
        const valid = !Number.isNaN(date.getTime());
        const isLast = index === days.length - 1;
        const text = day.label ?? (valid ? fullDate.format(date) : "");
        return (
          <li
            key={valid ? date.toISOString() : index}
            className="flex flex-col items-center gap-1.5"
          >
            <span
              title={text || undefined}
              className="flex aspect-square w-full max-w-9 items-center justify-center rounded-full"
              style={{ background: day.active ? color : "var(--paper-3)" }}
            >
              {day.active && (
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="#0D0E10"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d={CHECK} />
                </svg>
              )}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "text-[11px] uppercase",
                isLast ? "font-medium text-ink" : "text-ink-2",
              )}
            >
              {valid ? weekday.format(date) : ""}
            </span>
            <span className="sr-only">{text}</span>
          </li>
        );
      })}
    </ol>
  );
}
