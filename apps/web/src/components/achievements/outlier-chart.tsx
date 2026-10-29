import type { OutlierDay } from "@tibiarise/shared";

const HEIGHT = 120;
const BAR = 14;
const GAP = 6;

/**
 * Bars of the last 30 server saves on hardcore: days that count in the
 * vocation colour, out-of-curve days hatched, a dashed line at the limit.
 */
export function OutlierChart({
  days,
  label,
  outlierLabel,
  formatXp,
}: {
  days: OutlierDay[];
  label: string;
  /** Text for a hatched day, e.g. "fora da curva". */
  outlierLabel: string;
  formatXp: (xp: number) => string;
}) {
  const max = Math.max(1, ...days.map((day) => day.xp));
  const limit = days[days.length - 1]?.limit ?? null;
  const width = days.length * (BAR + GAP);
  const patternId = "tr-outlier-hatch";

  return (
    <figure className="m-0">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        className="h-32 w-full"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id={patternId}
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="5" height="5" fill="var(--paper-3)" />
            <rect width="2" height="5" fill="var(--voc)" />
          </pattern>
        </defs>
        {days.map((day, index) => {
          const h = Math.max(2, (day.xp / max) * (HEIGHT - 8));
          return (
            <rect
              key={day.date}
              x={index * (BAR + GAP)}
              y={HEIGHT - h}
              width={BAR}
              height={h}
              rx={4}
              fill={day.outlier ? `url(#${patternId})` : "var(--voc)"}
              stroke={day.outlier ? "var(--voc)" : undefined}
              strokeWidth={day.outlier ? 1 : undefined}
            >
              <title>
                {`${day.date} · ${formatXp(day.xp)}${day.outlier ? ` · ${outlierLabel}` : ""}`}
              </title>
            </rect>
          );
        })}
        {limit !== null && limit <= max ? (
          <line
            x1={0}
            x2={width}
            y1={HEIGHT - (limit / max) * (HEIGHT - 8)}
            y2={HEIGHT - (limit / max) * (HEIGHT - 8)}
            stroke="var(--ink-2)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
      </svg>
      <figcaption className="sr-only">
        {days
          .filter((day) => day.outlier)
          .map((day) => `${day.date}: ${formatXp(day.xp)} (${outlierLabel})`)
          .join("; ")}
      </figcaption>
    </figure>
  );
}
