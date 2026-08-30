"use client";

import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { Button } from "@tibiarise/ui";
import Image from "next/image";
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
  const t = useTranslations("ErrorStates.boundary");

  useEffect(() => {
    capturePostHogException(error, { error_boundary: "public" });
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
      <Image src="/error.jpg" alt="Error" width={400} height={400} />
      <h1 className="font-bold text-3xl">Oops! An error occurred.</h1>
      <p>Sorry about that! We&apos;ll fix it as soon as possible.</p>
      <div className="flex items-center gap-3">
        <Button onClick={reset} className="h-9 px-4 text-[13px] gap-2">
          <ArrowClockwiseIcon className="h-3.5 w-3.5" />
          {t("retry")}
        </Button>
        <Link passHref href="/">
          <Button variant="outline">Go back home</Button>
        </Link>
      </div>
    </div>
  );
}
