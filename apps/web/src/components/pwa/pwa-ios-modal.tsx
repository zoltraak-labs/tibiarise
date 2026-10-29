"use client";

import { Export, PlusSquare, X } from "@phosphor-icons/react";
import Image from "next/image";
import { usePwa } from "./pwa-provider";

export function PwaIosModal() {
  const { showIosModal, setShowIosModal } = usePwa();

  if (!showIosModal) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center"
      onClick={() => setShowIosModal(false)}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-border bg-paper-2 p-6 text-left shadow-2xl animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setShowIosModal(false)}
          aria-label="Fechar"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-ink-2 hover:bg-paper-3 hover:text-ink"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-paper-3">
            <Image
              src="/icons/icon-192x192.png"
              alt="TibiaRise icon"
              width={36}
              height={36}
              className="rounded-md"
            />
          </div>
          <div>
            <h2
              id="ios-install-title"
              className="text-base font-semibold text-ink"
            >
              Instalar no iPhone / iPad
            </h2>
            <p className="text-xs text-ink-2">
              Siga os passos abaixo no Safari
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3.5">
          <div className="flex items-start gap-3 rounded-xl border border-border bg-paper-3 p-3 text-xs leading-relaxed text-ink">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-text">
              <Export size={16} weight="bold" />
            </div>
            <div>
              <span className="font-semibold text-white">
                1. Toque em Compartilhar
              </span>
              <p className="text-ink-2">
                Na barra inferior do Safari, clique no ícone de compartilhamento
                (quadrado com seta para cima).
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-border bg-paper-3 p-3 text-xs leading-relaxed text-ink">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-text">
              <PlusSquare size={16} weight="bold" />
            </div>
            <div>
              <span className="font-semibold text-white">
                2. Adicionar à Tela de Início
              </span>
              <p className="text-ink-2">
                Role para baixo na lista de opções e selecione "Adicionar à Tela
                de Início".
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-border bg-paper-3 p-3 text-xs leading-relaxed text-ink">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-text font-mono text-xs">
              3
            </div>
            <div>
              <span className="font-semibold text-white">3. Confirmar</span>
              <p className="text-ink-2">
                Toque em "Adicionar" no canto superior direito. O TibiaRise
                funcionará como um app nativo!
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowIosModal(false)}
          className="mt-5 w-full rounded-xl bg-brand py-2.5 text-center text-xs font-medium text-[#0d0e10] transition-[filter] hover:brightness-105"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}
