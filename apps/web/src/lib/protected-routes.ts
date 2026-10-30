/** Sections that need a signed-in user, without the locale prefix. */
export const PROTECTED_ROUTES = [
  "/dashboard",
  "/settings",
  "/streamers/studio",
];

/**
 * Whether a path is a protected section or below it, with or without a
 * locale prefix. Matches whole segments: /dashboard and /en/dashboard/party
 * are protected, /character/settingsX is not.
 */
export function isProtectedPath(
  pathname: string,
  locales: readonly string[],
): boolean {
  const segments = pathname.split("/");
  const unprefixed = locales.includes(segments[1])
    ? `/${segments.slice(2).join("/")}`
    : pathname;
  return PROTECTED_ROUTES.some(
    (route) => unprefixed === route || unprefixed.startsWith(`${route}/`),
  );
}
