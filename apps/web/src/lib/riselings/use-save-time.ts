"use client";

import { nextServerSave } from "@tibiarise/shared/server-save";
import { useLocale } from "next-intl";
import { useEffect, useState } from "react";

function clock(locale: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(nextServerSave());
}

/**
 * The time of the next server save (10:00 in Berlin) on the viewer's clock.
 * The server has no viewer time zone, so it renders Berlin time first and the
 * browser switches to local time once mounted.
 */
export function useSaveTime(): string {
  const locale = useLocale();
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => setLocal(clock(locale)), [locale]);
  return local ?? clock(locale, "Europe/Berlin");
}
