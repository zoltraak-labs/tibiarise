import { useMemo } from "react";
import type { MirrorsView, TimersView, UiState } from "./companion";
import { normalize } from "./hotkey";

/**
 * Every global hotkey in use, normalized, with a name for the feature that
 * uses it. A field never clashes with its own value (`HotkeyInput` checks).
 */
export function useHotkeyOwners(
  state: UiState | null,
  mirrors: MirrorsView | null,
  timers: TimersView | null,
) {
  return useMemo(() => {
    const owners = new Map<string, string>();
    const add = (hotkey: string | null | undefined, owner: string) => {
      if (hotkey?.trim()) owners.set(normalize(hotkey), owner);
    };
    add(state?.snapHotkey, "Snap");
    add(state?.snapRegionHotkey, "Snap com recorte");
    add(state?.mirrorsHotkey, "Esconder mirrors");
    add(state?.editorHotkey, "Ajustar mirrors");
    for (const preset of mirrors?.presets ?? [])
      add(preset.hotkey, `Preset ${preset.name}`);
    for (const timer of timers?.timers ?? [])
      add(timer.hotkey, `Timer ${timer.name}`);
    return owners;
  }, [state, mirrors, timers]);
}
