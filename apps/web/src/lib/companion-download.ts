/**
 * The Windows installer lives in the site's Vercel Blob store. The release
 * workflow overwrites this same path on every version (5-minute cache), so
 * the link never changes. NEXT_PUBLIC_COMPANION_DOWNLOAD_URL can point
 * elsewhere, e.g. for a test build.
 */
export const COMPANION_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_COMPANION_DOWNLOAD_URL ||
  "https://ayfukl2ruksosunb.public.blob.vercel-storage.com/companion/TibiaRise-Companion-x64-setup.exe";

/** Shown next to the download button. Update together with a release. */
export const COMPANION_VERSION = "0.2.0";
export const COMPANION_SIZE = "16 MB";

/** The explainer exists in Portuguese and English; Spanish gets English. */
export function companionVideo(locale: string) {
  const lang = locale === "pt" ? "pt" : "en";
  return {
    src: `/companion/companion-${lang}.mp4`,
    poster: `/companion/companion-${lang}.jpg`,
  };
}
