// The file the app's updater reads (`companion/latest.json` on downloads.tibiarise.app). The
// shape is Tauri's static updater manifest: it validates the whole file
// before it compares versions, so every platform listed must be complete.

export const WINDOWS_TARGET = "windows-x86_64";

export function buildManifest({ version, notes, publishedAt, signature, url }) {
  if (!signature?.trim()) {
    throw new Error("The installer has no signature to put in the manifest");
  }
  return {
    version,
    notes: notes ?? "",
    pub_date: publishedAt.toISOString(),
    platforms: {
      [WINDOWS_TARGET]: { signature: signature.trim(), url },
    },
  };
}
