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

export default function PublicError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("ErrorStates.publicBoundary");
  useEffect(() => {
    capturePostHogException(error, { error_boundary: "public" });
  }, [error]);

  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center gap-5 px-4 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-terra/30 bg-terra/10">
        <WarningCircleIcon className="h-7 w-7 text-terra" />
      </div>
      <div className="max-w-md space-y-2">
        <h1 className="text-[22px] font-medium tracking-[-0.02em] text-ink">
          {t("title")}
        </h1>
        <p className="text-sm leading-relaxed text-ink-3">{t("description")}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button onClick={reset} className="min-h-11 gap-2 px-4 text-sm">
          <ArrowClockwiseIcon className="h-4 w-4" />
          {t("retry")}
        </Button>
        <Link href="/">
          <Button
            variant="outline"
            className="min-h-11 w-full gap-2 px-4 text-sm"
          >
            <HouseIcon className="h-4 w-4" />
            {t("goHome")}
          </Button>
        </Link>
      </div>
    </div>
  );
}
