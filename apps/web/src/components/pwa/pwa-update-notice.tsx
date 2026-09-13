"use client";

import { ArrowsClockwise } from "@phosphor-icons/react";
import { usePwa } from "./pwa-provider";

export function PwaUpdateNotice() {
  const { isUpdateAvailable, updateApp } = usePwa();

  if (!isUpdateAvailable) return null;

  return (
    <aside
      aria-label="Atualização do aplicativo disponível"
      className="fixed top-4 left-4 right-4 z-50 mx-auto max-w-md animate-in fade-in slide-in-from-top-4 duration-300"
    >
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[rgba(122,173,110,0.3)] bg-[#24211a]/95 p-3.5 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4a6741]/20 text-[#7aad6e]">
            <ArrowsClockwise size={18} className="animate-spin" />
          </div>
          <div>
            <h2 className="text-xs font-semibold text-[#f0ede8]">
              Atualização disponível
            </h2>
            <p className="text-[11px] text-[#aaa59c]">
              Uma nova versão do TibiaRise está pronta.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={updateApp}
          className="rounded-lg bg-[#4a6741] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#3d5536] active:scale-95"
        >
          Atualizar agora
        </button>
      </div>
    </aside>
  );
}
