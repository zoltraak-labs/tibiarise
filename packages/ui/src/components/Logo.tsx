import { clsx } from "clsx";
import type React from "react";
import {
  EDITORIAL_DOT_PATH,
  EDITORIAL_WORDMARK_PATHS,
  WORDMARK_PATHS,
} from "./logo-paths";

/**
 * How the mark is coloured.
 * - `auto`: ink base and a step that follows the theme (#4B4CD6 on light,
 *   #8C8DFF on dark). The default for in-app use.
 * - `dark`: for dark backgrounds: paper base, #8C8DFF step.
 * - `ink`: for light backgrounds: ink base, #4B4CD6 step.
 * - `mono`: one ink colour, no indigo (print, stamps). Takes `currentColor`.
 * - `white`: one paper colour, for indigo or dark photo backgrounds.
 */
export type LogoTone = "auto" | "dark" | "ink" | "mono" | "white";

interface LogoProps {
  /**
   * `light` is the theme-following lockup (alias of tone `auto`), `dark` and
   * `ink` force the colours for a known background, `mono` and `white` are
   * single colour, `icon` renders only the symbol and `editorial` is the
   * wordmark with the raised dot (cards and social, never the main logo).
   */
  variant?: "light" | "dark" | "ink" | "mono" | "white" | "icon" | "editorial";
  /** Height of the lockup in px (the nav uses 24). */
  size?: number;
  className?: string;
}

const INK = "#15161A";
const PAPER = "#F2F2EF";
const INDIGO_LIGHT_BG = "#4B4CD6";
const INDIGO_DARK_BG = "#8C8DFF";

type Fills = {
  base: string | undefined;
  step: string | undefined;
  baseClass?: string;
  stepClass?: string;
};

function fillsFor(tone: LogoTone): Fills {
  switch (tone) {
    case "dark":
      return { base: PAPER, step: INDIGO_DARK_BG };
    case "ink":
      return { base: INK, step: INDIGO_LIGHT_BG };
    case "mono":
      return { base: "currentColor", step: "currentColor" };
    case "white":
      return { base: PAPER, step: PAPER };
    default:
      return {
        base: undefined,
        step: undefined,
        baseClass: "fill-ink",
        stepClass: "fill-[#4B4CD6] dark:fill-[#8C8DFF]",
      };
  }
}

/** The symbol: two squares on the ground and one stepped up in indigo. */
const Squares: React.FC<{ fills: Fills }> = ({ fills }) => (
  <>
    <rect
      x="1"
      y="9"
      width="6"
      height="6"
      fill={fills.base}
      className={fills.baseClass}
    />
    <rect
      x="9"
      y="9"
      width="6"
      height="6"
      fill={fills.base}
      className={fills.baseClass}
    />
    <rect
      x="9"
      y="1"
      width="6"
      height="6"
      fill={fills.step}
      className={fills.stepClass}
    />
  </>
);

/**
 * The TibiaRise symbol alone (spec: three squares, 6 units with a gap of 2),
 * no background square. `tile` puts it on the ink rounded square used for
 * app icons and avatars (symbol at 56% of the tile).
 */
export const LogoIcon: React.FC<{
  size?: number;
  tone?: LogoTone;
  tile?: boolean;
  className?: string;
}> = ({ size = 36, tone = "auto", tile = false, className }) => {
  if (tile) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
        focusable="false"
      >
        <rect width="36" height="36" rx="8" fill={INK} />
        <svg x="8" y="8" width="20" height="20" viewBox="1 1 14 14">
          <Squares fills={fillsFor("dark")} />
        </svg>
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="1 1 14 14"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <Squares fills={fillsFor(tone)} />
    </svg>
  );
};

/**
 * Brand lockup: the symbol plus "tibiarise" (lowercase Allo 600 outlines).
 * `icon` renders only the symbol; `editorial` renders the wordmark with the
 * raised dot, ink only.
 */
export const Logo: React.FC<LogoProps> = ({
  variant = "light",
  size = 24,
  className,
}) => {
  if (variant === "icon") {
    return <LogoIcon size={size} className={className} />;
  }

  if (variant === "editorial") {
    return (
      <svg
        height={size}
        width={(size * 53.98) / 16}
        viewBox="-0.3 0 53.98 16"
        role="img"
        aria-label="tibiarise"
        className={clsx("fill-ink", className)}
      >
        {EDITORIAL_WORDMARK_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
        <g transform="translate(0 -5.427)">
          <path d={EDITORIAL_DOT_PATH} />
        </g>
      </svg>
    );
  }

  const tone: LogoTone = variant === "light" ? "auto" : variant;
  const fills = fillsFor(tone);

  return (
    <svg
      height={size}
      width={(size * 71.42) / 16}
      viewBox="0 0 71.42 16"
      role="img"
      aria-label="tibiarise"
      className={clsx("block shrink-0 select-none", className)}
    >
      <Squares fills={fills} />
      {WORDMARK_PATHS.map((d) => (
        <path key={d} d={d} fill={fills.base} className={fills.baseClass} />
      ))}
    </svg>
  );
};
