/** Tibia shorthand: 4_500_000_000 → "4.50kkk", 48_600_000 → "48.6kk". */
export function formatShort(value: number): string {
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);

  if (abs >= 1_000_000_000)
    return `${sign}${(abs / 1_000_000_000).toFixed(2).replace(/\.?0+$/, "")}kkk`;
  if (abs >= 1_000_000)
    return `${sign}${(abs / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}kk`;
  if (abs >= 1_000)
    return `${sign}${(abs / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${sign}${abs}`;
}

/** Same as `formatShort` but keeps an explicit sign for balance figures. */
export function formatSigned(value: number): string {
  return value > 0 ? `+${formatShort(value)}` : formatShort(value);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function formatDay(date: string, locale: string): string {
  return new Date(date).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  });
}

export function formatDate(date: string, locale: string): string {
  return new Date(date).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(date: string, locale: string): string {
  const parsed = new Date(date);
  return `${parsed.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  })} ${parsed.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export function percent(fraction: number): string {
  return `${(fraction * 100).toFixed(1)}%`;
}
