"use client";

import NextError from "next/error";
import { useEffect } from "react";
import { capturePostHogException } from "@/components/utils/posthog";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    capturePostHogException(error, { error_boundary: "global" });
  }, [error]);

  return (
    <html lang="en">
      <body>
        <NextError statusCode={0} />
      </body>
    </html>
  );
}
