import { clsx } from "clsx";
import type React from "react";

interface LogoProps {
  /**
   * "light" follows the theme (ink wordmark), "dark" forces a light wordmark
   * for dark backgrounds, "icon" renders only the mark.
   */
  variant?: "light" | "dark" | "icon";
  /** Size of the square mark in px. The wordmark scales with it (36 → 21px). */
  size?: number;
  className?: string;
}

/** "R" stroke and four-point spark, drawn in a 24×24 box. */
const R_PATH = "M6.5 20.5V4.5h5.8a4 4 0 0 1 0 8H6.5 M11.8 12.5l4.4 8";
const SPARK_PATH = "M19.5 1.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z";

/**
 * The TibiaRise mark (spec §1.4): a 36px indigo square with an 11px radius,
 * the "R" stroke in #0D0E10 and a spark in the corner. The 24px glyph sits
 * inset at 22/36 of the square, as in the canvas.
 */
export const LogoIcon: React.FC<{
  size?: number;
  className?: string;
}> = ({ size = 36, className }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="36" height="36" rx="11" fill="#8C8DFF" />
      <g transform="translate(7 7) scale(0.9167)">
        <path
          d={R_PATH}
          fill="none"
          stroke="#0D0E10"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d={SPARK_PATH} fill="#0D0E10" />
      </g>
    </svg>
  );
};

/**
 * Brand lockup: the mark plus the "TibiaRise" wordmark in Fraunces 600.
 * `icon` renders only the mark.
 */
export const Logo: React.FC<LogoProps> = ({
  variant = "light",
  size = 36,
  className,
}) => {
  const isIconOnly = variant === "icon";

  return (
    <div
      className={clsx(
        "flex items-center gap-2.5 select-none",
        variant === "dark" ? "text-[#F2F2EF]" : "text-ink",
        className,
      )}
    >
      <LogoIcon size={size} />
      {!isIconOnly && (
        <span
          className="font-display font-semibold leading-none tracking-[-0.02em]"
          style={{
            fontSize: `${Math.round((size * 21) / 36)}px`,
            fontVariationSettings: "'SOFT' 100, 'opsz' 144",
          }}
        >
          TibiaRise
        </span>
      )}
    </div>
  );
};
