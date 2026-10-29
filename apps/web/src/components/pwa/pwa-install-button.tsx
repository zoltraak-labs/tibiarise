"use client";

import { DownloadSimple } from "@phosphor-icons/react";
import { usePwa } from "./pwa-provider";

export function PwaInstallButton({
  className = "",
  variant = "default",
}: {
  className?: string;
  variant?: "default" | "outline" | "subtle";
}) {
  const { isInstallable, install } = usePwa();

  if (!isInstallable) return null;

  const baseStyles =
    "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors active:scale-95";

  const variantStyles = {
    default: "bg-brand text-[#0d0e10] hover:brightness-105",
    outline:
      "border border-border bg-transparent text-ink hover:bg-paper-3",
    subtle:
      "bg-paper-3 text-ink hover:bg-paper-3",
  }[variant];

  return (
    <button
      type="button"
      onClick={() => install()}
      className={`${baseStyles} ${variantStyles} ${className}`}
      title="Instalar TibiaRise no seu dispositivo"
    >
      <DownloadSimple size={14} weight="bold" />
      <span>Instalar App</span>
    </button>
  );
}
