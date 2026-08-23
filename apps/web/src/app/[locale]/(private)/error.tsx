"use client";

import {
  ArrowClockwiseIcon,
  HouseIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { capturePostHogException } from "@/components/utils/posthog";
import { Link } from "@/i18n/routing";

export default function PrivateError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("ErrorStates.boundary");

  useEffect(() => {
    console.error("Private area error boundary:", error);
    capturePostHogException(error, { error_boundary: "private" });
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
      <div className="flex items-center gap-3">
        <Button onClick={reset} className="h-9 px-4 text-[13px] gap-2">
          <ArrowClockwiseIcon className="h-3.5 w-3.5" />
          {t("retry")}
        </Button>
        <Link href="/dashboard">
          <Button variant="outline" className="h-9 px-4 text-[13px] gap-2">
            <HouseIcon className="h-3.5 w-3.5" />
            {t("goToDashboard")}
          </Button>
        </Link>
      </div>
    </div>
  );
}
