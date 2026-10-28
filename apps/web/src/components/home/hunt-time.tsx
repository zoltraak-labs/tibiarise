"use client";

import { useLocale } from "next-intl";
import { useEffect, useState } from "react";

/**
 * When a shared hunt was logged. The server has no viewer time zone, so it
 * renders UTC first and switches to the viewer's local clock after mount.
 * Older entries also show the day so "09:53" is never ambiguous.
 */
export function HuntTime({ at }: { at: Date | string }) {
  const locale = useLocale();
  const [timeZone, setTimeZone] = useState<string | undefined>("UTC");

  useEffect(() => {
    setTimeZone(undefined);
  }, []);

  const date = new Date(at);
  const dayKey = (value: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone }).format(value);
  const sameDay = dayKey(date) === dayKey(new Date());

  const label = new Intl.DateTimeFormat(locale, {
    ...(sameDay ? {} : { day: "numeric", month: "short" }),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(date);

  return (
    <time dateTime={date.toISOString()} suppressHydrationWarning>
      {label}
    </time>
  );
}
