"use client";

import { DownloadSimple, X } from "@phosphor-icons/react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePwa } from "./pwa-provider";

const STORAGE_KEY = "tibiarise-pwa-dismissed-at";
const DISMISS_DAYS = 7;

export function PwaInstallBanner() {
  const { isInstallable, install } = usePwa();
  const [isDismissed, setIsDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const dismissedAt = localStorage.getItem(STORAGE_KEY);
    if (dismissedAt) {
      const diffDays =
        (Date.now() - Number.parseInt(dismissedAt, 10)) / (1000 * 60 * 60 * 24);
      if (diffDays < DISMISS_DAYS) {
        setIsDismissed(true);
        return;
      }
    }
    setIsDismissed(false);
  }, []);

  if (!isInstallable || isDismissed) {
    return null;
  }

  const handleDismiss = () => {
    setIsDismissed(true);
    localStorage.setItem(STORAGE_KEY, Date.now().toString());
  };

  const handleInstall = async () => {
    await install();
  };

  return (
    <aside
      aria-label="Instalação do aplicativo"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md animate-in fade-in slide-in-from-bottom-4 duration-300 md:bottom-6 md:right-6 md:left-auto"
    >
      <div className="flex items-center gap-3.5 rounded-2xl border border-[rgba(240,237,232,0.12)] bg-[#24211a]/95 p-3.5 shadow-2xl backdrop-blur-md">
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[rgba(240,237,232,0.1)] bg-[#16120e]">
          <Image
            src="/icons/icon-192x192.png"
            alt="TibiaRise icon"
            width={40}
            height={40}
            className="rounded-lg"
          />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-medium text-[#f0ede8]">
            Instalar TibiaRise
          </h2>
          <p className="truncate text-xs text-[#aaa59c]">
            Acesse direto da sua tela inicial e use offline
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstall}
            className="flex items-center gap-1.5 rounded-lg bg-[#4a6741] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#3d5536] active:scale-95"
          >
            <DownloadSimple size={14} weight="bold" />
            <span>Instalar</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Fechar banner de instalação"
            className="rounded-lg p-1.5 text-[#aaa59c] transition-colors hover:bg-[rgba(240,237,232,0.08)] hover:text-[#f0ede8]"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
