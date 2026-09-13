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
    default: "bg-[#4a6741] text-white hover:bg-[#3d5536]",
    outline:
      "border border-[rgba(240,237,232,0.15)] bg-transparent text-[#f0ede8] hover:bg-[rgba(240,237,232,0.05)]",
    subtle:
      "bg-[rgba(240,237,232,0.06)] text-[#f0ede8] hover:bg-[rgba(240,237,232,0.1)]",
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
