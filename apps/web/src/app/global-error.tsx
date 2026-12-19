"use client";

import { useEffect, useState } from "react";
import { capturePostHogException } from "@/components/utils/posthog";
import "./globals.css";

// Runs outside the intl provider and root layout, so the copy lives here.
const COPY = {
  pt: {
    title: "Algo deu errado",
    description: "Algo quebrou ao carregar o tibiarise. Tente de novo.",
    retry: "Tentar novamente",
  },
  en: {
    title: "Something went wrong",
    description: "Something broke while loading tibiarise. Try again.",
    retry: "Try again",
  },
  es: {
    title: "Algo salió mal",
    description: "Algo falló al cargar tibiarise. Inténtalo de nuevo.",
    retry: "Intentar de nuevo",
  },
  pl: {
    title: "Coś poszło nie tak",
    description:
      "Coś się zepsuło podczas ładowania tibiarise. Spróbuj ponownie.",
    retry: "Spróbuj ponownie",
  },
} as const;

type Locale = keyof typeof COPY;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [locale, setLocale] = useState<Locale>("pt");

  useEffect(() => {
    capturePostHogException(error, { error_boundary: "global" });
  }, [error]);

  useEffect(() => {
    const segment = window.location.pathname.split("/")[1];
    if (segment in COPY) {
      setLocale(segment as Locale);
    }
  }, []);

  const copy = COPY[locale];

  return (
    <html lang={locale} className="dark">
      <body className="bg-paper font-sans text-ink">
        <title>{`${copy.title} · tibiarise`}</title>
        <main className="flex min-h-dvh items-center justify-center px-4">
          <div
            role="alert"
            className="flex w-full max-w-[560px] flex-col items-center gap-6 rounded-[32px] bg-paper-2 px-6 py-12 text-center shadow-[var(--shadow)]"
          >
            <h1 className="text-[40px] leading-[1.05] font-semibold tracking-[-0.02em]">
              {copy.title}
            </h1>
            <p className="text-[15px] text-ink-2">{copy.description}</p>
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-brand px-5 text-[15px] font-medium text-[#0d0e10] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
            >
              {copy.retry}
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
