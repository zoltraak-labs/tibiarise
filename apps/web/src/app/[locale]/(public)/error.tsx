"use client";

import * as Sentry from "@sentry/nextjs";
import { Button } from "@tibiarise/ui";
import Image from "next/image";
import { useEffect } from "react";
import { Link } from "@/i18n/routing";

export default function PublicError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
      <Image src="/error.jpg" alt="Error" width={400} height={400} />
      <h1 className="font-bold text-3xl">Oops! An error occurred.</h1>
      <p>Sorry about that! We&apos;ll fix it as soon as possible.</p>
      <Link passHref href="/">
        <Button variant="outline">Go back home</Button>
      </Link>
    </div>
  );
}
