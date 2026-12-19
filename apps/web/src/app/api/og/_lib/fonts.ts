import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Allo as static TTF instances for Satori (it reads ttf/otf/woff, not the
 * variable woff2 the site serves). Cut from AlloVariable.woff2 with ROND 50:
 * "Allo" at opsz 14 for text, "Allo Display" at opsz 32 for big numbers and
 * titles. Files live in apps/web/assets/og-fonts.
 */
export type OgFont = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 500 | 600;
  style: "normal";
};

const FILES: { name: string; file: string; weight: OgFont["weight"] }[] = [
  { name: "Allo", file: "Allo-400.ttf", weight: 400 },
  { name: "Allo", file: "Allo-600.ttf", weight: 600 },
  { name: "Allo Display", file: "AlloDisplay-500.ttf", weight: 500 },
  { name: "Allo Display", file: "AlloDisplay-600.ttf", weight: 600 },
];

let cache: Promise<OgFont[]> | null = null;

/** Read once per server instance; an unreadable file falls back to the default font. */
export function loadAlloFonts(): Promise<OgFont[]> {
  if (!cache) {
    cache = Promise.all(
      FILES.map(async ({ name, file, weight }) => {
        const buffer = await readFile(
          join(process.cwd(), "assets/og-fonts", file),
        );
        const data = buffer.buffer.slice(
          buffer.byteOffset,
          buffer.byteOffset + buffer.byteLength,
        ) as ArrayBuffer;
        return { name, data, weight, style: "normal" } satisfies OgFont;
      }),
    ).catch(() => {
      cache = null;
      return [];
    });
  }
  return cache;
}
