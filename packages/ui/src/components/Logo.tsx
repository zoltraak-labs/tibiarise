import { clsx } from "clsx";
import type React from "react";

interface LogoProps {
  variant?: "light" | "dark" | "icon";
  size?: number;
  className?: string;
}

/**
 * The TibiaRise mark: an indigo rounded square with an "R" stroke and a
 * four-point spark. Spec viewBox is 24; the square is drawn in the same space.
 */
export const LogoIcon: React.FC<{
  size?: number;
  className?: string;
}> = ({ size = 36, className }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="0" y="0" width="24" height="24" rx="7.3" fill="#8C8DFF" />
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
        "flex items-center gap-2.5 select-none text-ink",
        className,
      )}
    >
      <LogoIcon size={size} />
      {!isIconOnly && (
        <span
          className="font-display font-semibold leading-none tracking-tight"
          style={{
            fontSize: `${Math.round(size * 0.55)}px`,
            fontVariationSettings: "'SOFT' 100, 'opsz' 144",
          }}
        >
          TibiaRise
        </span>
      )}
    </div>
  );
};
