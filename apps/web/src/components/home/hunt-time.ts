const HUNT_TIME_ZONE = "America/Sao_Paulo";

export function formatHuntTime(value: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: HUNT_TIME_ZONE,
  }).format(new Date(value));
}
