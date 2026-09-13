"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export default function OfflinePage() {
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      window.location.reload();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <div className="mx-auto max-w-md rounded-2xl border border-[rgba(240,237,232,0.1)] bg-[#24211a] p-8 shadow-2xl">
        <div className="mb-6 flex justify-center">
          <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-[rgba(240,237,232,0.12)] bg-[#16120e]">
            <Image
              src="/icons/icon-192x192.png"
              alt="TibiaRise"
              width={56}
              height={56}
              priority
              className="rounded-lg"
            />
          </div>
        </div>

        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[rgba(160,80,64,0.3)] bg-[rgba(160,80,64,0.15)] px-3 py-1 text-xs font-medium text-[#e08b7b]">
          <span className="h-2 w-2 rounded-full bg-[#e08b7b] animate-pulse" />
          Modo Offline
        </div>

        <h1 className="mt-4 font-sans text-2xl font-semibold tracking-tight text-[#f0ede8]">
          Sem conexão com a internet
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[#aaa59c]">
          Não foi possível carregar esta página porque seu dispositivo está
          offline. Verifique sua rede Wi-Fi ou dados móveis para continuar sua
          jornada.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={handleRetry}
            className="w-full rounded-lg bg-[#4a6741] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#3d5536] active:scale-[0.98]"
          >
            Tentar reconectar
          </button>

          <button
            type="button"
            onClick={() => window.history.back()}
            className="w-full rounded-lg border border-[rgba(240,237,232,0.15)] bg-transparent px-4 py-2.5 text-sm font-medium text-[#aaa59c] transition-colors hover:bg-[rgba(240,237,232,0.05)] hover:text-[#f0ede8]"
          >
            Voltar à página anterior
          </button>
        </div>

        <p className="mt-6 text-xs text-[#6b675f]">
          Páginas e ferramentas já visualizadas continuam acessíveis no cache do
          aplicativo.
        </p>
      </div>
    </main>
  );
}
