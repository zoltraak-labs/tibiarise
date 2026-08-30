"use client";

import { ArrowClockwiseIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { capturePostHogException } from "@/components/utils/posthog";

export default function InternalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("ErrorStates.boundary");

  useEffect(() => {
    console.error("Internal area error boundary:", error);
    capturePostHogException(error, { error_boundary: "internal" });
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-8 py-6 text-center gap-5">
      <div className="w-14 h-14 rounded-full bg-terra/10 border border-terra/30 flex items-center justify-center">
        <WarningCircleIcon className="w-7 h-7 text-terra" />
      </div>
      <div className="space-y-1.5 max-w-sm">
        <h1 className="text-[22px] font-medium tracking-[-0.02em] text-ink">
          {t("title")}
        </h1>
        <p className="font-mono text-[12px] text-ink-3">{t("description")}</p>
      </div>
      <Button onClick={reset} className="h-9 px-4 text-[13px] gap-2">
        <ArrowClockwiseIcon className="h-3.5 w-3.5" />
        {t("retry")}
      </Button>
    </div>
  );
}
