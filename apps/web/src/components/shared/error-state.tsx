"use client";

import { ArrowClockwiseIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { capturePostHogException } from "@/components/utils/posthog";
import { Link } from "@/i18n/routing";

const PILL =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]";

/**
 * Body shared by the route error boundaries: says what happened, offers a
 * retry and a way back. `area` picks the copy and where "back" goes.
 */
export function ErrorState({
  error,
  reset,
  area,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  area: "public" | "private" | "internal";
}) {
  const t = useTranslations("ErrorStates.boundary");

  useEffect(() => {
    console.error(`${area} error boundary:`, error);
    capturePostHogException(error, { error_boundary: area });
  }, [error, area]);

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-[1200px] items-center justify-center px-4 py-16 sm:px-8">
      <div
        role="alert"
        className="flex w-full max-w-[560px] flex-col items-center gap-6 rounded-[32px] bg-paper-2 px-6 py-12 text-center shadow-[var(--shadow)] sm:px-12"
      >
        <WarningCircleIcon aria-hidden="true" className="size-10 text-danger" />
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[44px] leading-[1.05] font-medium tracking-[-0.02em] text-ink">
            {t("title")}
          </h1>
          <p className="text-[15px] text-ink-2">
            {t(area === "public" ? "descriptionPublic" : "description")}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className={`${PILL} cursor-pointer bg-brand text-[#0d0e10]`}
          >
            <ArrowClockwiseIcon aria-hidden="true" className="size-4" />
            {t("retry")}
          </button>
          {area !== "internal" && (
            <Link
              href={area === "private" ? "/dashboard" : "/"}
              className={`${PILL} bg-paper-3 text-ink`}
            >
              {t(area === "private" ? "goToDashboard" : "goHome")}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
