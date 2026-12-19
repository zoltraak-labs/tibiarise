import { knownLocale } from "@/lib/login-events";

export type SiteSurface = "site" | "dashboard" | "studio";

/**
 * Which part of tibiarise a page belongs to, from its path: the public site,
 * the signed-in dashboard, or the stream studio. Registered on every event so
 * a chart can be split by surface without parsing URLs.
 */
export function surfaceOf(pathname: string | null | undefined): SiteSurface {
  const segments = (pathname ?? "").split("/").filter(Boolean);
  if (segments.length > 0 && knownLocale(segments[0]) === segments[0]) {
    segments.shift();
  }
  if (segments[0] === "dashboard") return "dashboard";
  if (segments[0] === "streamers" && segments[1] === "studio") return "studio";
  return "site";
}
