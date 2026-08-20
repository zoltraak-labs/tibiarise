/**
 * `formatNumberToLocale` used to live here with `en-US` hardcoded into it, so
 * every figure on every locale rendered in English notation. It has been
 * replaced by `useLocalizedNumber` in `./use-localized-number`, which reads the
 * locale next-intl resolved for the route. It is deliberately not re-exported
 * under the old name: a default-locale formatter is the kind of helper that
 * silently reintroduces the bug at the next call site.
 */

export function formatNumberToLocaleString(number: number, locale?: string) {
  return number.toLocaleString(locale);
}

export function convertMinutesToHoursAndMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}
