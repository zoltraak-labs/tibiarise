import { z } from "zod";
import { BOSS_ROOM_MAX_MECHANICS } from "./index";

/**
 * Presets of the Boss Timers form. tibiarise does not ship timings: they
 * change with game updates and a wrong one kills a party. A boss chip fills
 * the name, plus the timings this browser used last for that boss.
 */
export const SUGGESTED_BOSSES = [
  "Ferumbras",
  "Ghazbaran",
  "Morgaroth",
  "Orshabaal",
  "Zulazza the Corruptor",
  "Goshnar's Megalomania",
] as const;

export const BOSS_PRESETS_KEY = "tibiarise:boss-presets";
const MAX_PRESETS = 12;

const presetSchema = z.object({
  bossName: z.string().min(1),
  mechanics: z
    .array(
      z.object({
        name: z.string(),
        intervalSeconds: z.number().int().positive(),
        voiceAlert: z.string(),
        preAlertSeconds: z.number().int().nonnegative().optional(),
      }),
    )
    .min(1)
    .max(BOSS_ROOM_MAX_MECHANICS),
});
export type BossPreset = z.infer<typeof presetSchema>;

const sameBoss = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** What the browser stored, newest first. Anything unreadable is dropped. */
export function parseBossPresets(raw: string | null): BossPreset[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      const preset = presetSchema.safeParse(item);
      return preset.success ? [preset.data] : [];
    });
  } catch {
    return [];
  }
}

/** The boss moves to the front with its latest timings. */
export function withBossPreset(
  presets: BossPreset[],
  preset: BossPreset,
): BossPreset[] {
  return [
    preset,
    ...presets.filter((item) => !sameBoss(item.bossName, preset.bossName)),
  ].slice(0, MAX_PRESETS);
}

/** Chips of the form: bosses with saved timings first, then suggestions. */
export function bossChips(
  presets: BossPreset[],
): { name: string; preset: BossPreset | null }[] {
  return [
    ...presets.map((preset) => ({ name: preset.bossName, preset })),
    ...SUGGESTED_BOSSES.filter(
      (name) => !presets.some((preset) => sameBoss(preset.bossName, name)),
    ).map((name) => ({ name, preset: null })),
  ];
}
