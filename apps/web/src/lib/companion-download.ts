/**
 * The Windows installer lives in the site's Vercel Blob store. The release
 * workflow overwrites this same path on every version (5-minute cache), so
 * the link never changes. NEXT_PUBLIC_COMPANION_DOWNLOAD_URL can point
 * elsewhere, e.g. for a test build.
 */
export const COMPANION_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_COMPANION_DOWNLOAD_URL ||
  "https://ayfukl2ruksosunb.public.blob.vercel-storage.com/companion/TibiaRise-Companion-x64-setup.exe";

/** Fallbacks when the release can't be read (the Blob store is unreachable). */
export const COMPANION_VERSION = "0.2.0";
export const COMPANION_SIZE = "16 MB";

const REVALIDATE_SECONDS = 300;

export function formatInstallerSize(bytes: number) {
  return `${Math.round(bytes / 1024 / 1024)} MB`;
}

/**
 * The version and size shown next to the download button, read from what the
 * release workflow uploaded (the updater manifest and the installer itself),
 * so they never need editing by hand. Falls back to the constants above.
 */
export async function getCompanionRelease(): Promise<{
  version: string;
  size: string;
}> {
  const fallback = { version: COMPANION_VERSION, size: COMPANION_SIZE };
  const manifestUrl = COMPANION_DOWNLOAD_URL.replace(/[^/]+$/, "latest.json");
  const next = { revalidate: REVALIDATE_SECONDS };

  try {
    const [manifest, installer] = await Promise.all([
      fetch(manifestUrl, { next }),
      fetch(COMPANION_DOWNLOAD_URL, { method: "HEAD", next }),
    ]);
    const { version } = manifest.ok ? await manifest.json() : {};
    const bytes = Number(installer.headers.get("content-length"));
    return {
      version:
        typeof version === "string" && version ? version : fallback.version,
      size:
        installer.ok && bytes > 0 ? formatInstallerSize(bytes) : fallback.size,
    };
  } catch {
    return fallback;
  }
}

/** The explainer exists in Portuguese and English; Spanish gets English. */
export function companionVideo(locale: string) {
  const lang = locale === "pt" ? "pt" : "en";
  return {
    src: `/companion/companion-${lang}.mp4`,
    poster: `/companion/companion-${lang}.jpg`,
  };
}
