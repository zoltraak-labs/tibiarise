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
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-paper-2 p-8 shadow-2xl">
        <div className="mb-6 flex justify-center">
          <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-border bg-paper-3">
            <Image
              src="/icons/icon-192x192.png"
              alt="tibiarise"
              width={56}
              height={56}
              priority
              className="rounded-lg"
            />
          </div>
        </div>

        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-danger/30 bg-danger/15 px-3 py-1 text-xs font-medium text-danger">
          <span className="h-2 w-2 rounded-full bg-danger animate-pulse" />
          Modo Offline
        </div>

        <h1 className="mt-4 font-sans text-2xl font-semibold tracking-tight text-ink">
          Sem conexão com a internet
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-ink-2">
          Não foi possível carregar esta página porque seu dispositivo está
          offline. Verifique sua rede Wi-Fi ou dados móveis para continuar sua
          jornada.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={handleRetry}
            className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-[#0d0e10] transition-[filter,transform] hover:brightness-105 active:scale-[0.98]"
          >
            Tentar reconectar
          </button>

          <button
            type="button"
            onClick={() => window.history.back()}
            className="w-full rounded-lg border border-border bg-transparent px-4 py-2.5 text-sm font-medium text-ink-2 transition-colors hover:bg-paper-3 hover:text-ink"
          >
            Voltar à página anterior
          </button>
        </div>

        <p className="mt-6 text-xs text-ink-3">
          Páginas e ferramentas já visualizadas continuam acessíveis no cache do
          aplicativo.
        </p>
      </div>
    </main>
  );
}
