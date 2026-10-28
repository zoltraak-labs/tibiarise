import type React from "react";

/** Four-point spark of the brand (spec §1.3), 12×12 box. */
export const SPARK_PATH =
  "M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z";

export interface SparkleProps extends React.SVGAttributes<SVGSVGElement> {
  size?: number;
  /** Fill colour. Defaults to currentColor. */
  color?: string;
}

/**
 * Decorative spark used on records, level ups, achievements and the logo.
 * Always aria-hidden: pair it with text that carries the meaning.
 */
export function Sparkle({
  size = 12,
  color = "currentColor",
  ...props
}: SparkleProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fill={color}
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d={SPARK_PATH} />
    </svg>
  );
}
