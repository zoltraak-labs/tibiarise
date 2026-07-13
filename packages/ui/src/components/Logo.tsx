import { clsx } from "clsx";
import type React from "react";

interface LogoProps {
  variant?: "light" | "dark" | "icon";
  size?: number;
  className?: string;
}

export const LogoIcon: React.FC<{
  variant?: "light" | "dark";
  size?: number;
  className?: string;
}> = ({ variant = "light", size = 24, className }) => {
  const isLight = variant === "light";
  const stemColor = isLight ? "#16120E" : "#F6F4F0";
  const arrowColor = isLight ? "#4A6741" : "#7AAD6E";
  const echoOpacity = isLight ? "0.22" : "0.18";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 52 52"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Stem */}
      <path
        d="M26 40 L26 12"
        stroke={stemColor}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Upward Chevron (Rise Arrow) */}
      <path
        d="M17 20 L26 12 L35 20"
        stroke={arrowColor}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Downward Chevron (Echo) */}
      <path
        d="M20 34 L26 40 L32 34"
        stroke={stemColor}
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={echoOpacity}
      />
    </svg>
  );
};

export const Logo: React.FC<LogoProps> = ({
  variant = "light",
  size = 36,
  className,
}) => {
  const isIconOnly = variant === "icon";
  const actualVariant = variant === "dark" ? "dark" : "light";
  const isLight = actualVariant === "light";

  return (
    <div
      className={clsx(
        "flex items-center gap-3 font-sans tracking-tight select-none",
        isLight ? "text-ink" : "text-paper",
        className,
      )}
    >
      <LogoIcon variant={actualVariant} size={size} />
      {!isIconOnly && (
        <span
          className="text-[0.618em] font-light leading-none"
          style={{ fontSize: `${size * 0.6}px` }}
        >
          tibia
          <strong
            className="font-medium"
            style={{ color: isLight ? "#4A6741" : "#7AAD6E" }}
          >
            rise
          </strong>
        </span>
      )}
    </div>
  );
};
