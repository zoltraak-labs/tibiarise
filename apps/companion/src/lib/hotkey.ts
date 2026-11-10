/**
 * Global hotkeys as the player presses them. The text format is the one the
 * Rust side registers ("Ctrl+Shift+S", "Alt+F9", "F9").
 */

const MODIFIERS = ["Ctrl", "Alt", "Shift"] as const;
type Modifier = (typeof MODIFIERS)[number];

/** The key part of a `KeyboardEvent.code`, or null for a modifier alone. */
export function keyName(code: string): string | null {
  if (/^(Control|Shift|Alt|Meta)(Left|Right)$/.test(code)) return null;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  return code;
}

/** Keys that are safe alone: pressing them never types into the game. */
function standsAlone(key: string) {
  return /^F([1-9]|1[0-9]|2[0-4])$/.test(key);
}

export type Pressed = {
  /** The finished combination, or null while only modifiers are down. */
  value: string | null;
  /** What to show while the player is still pressing. */
  parts: string[];
  /** Why the combination cannot be used. */
  problem: string | null;
};

export function fromKeys(
  event: Pick<
    KeyboardEvent,
    "code" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey"
  >,
): Pressed {
  const modifiers: Modifier[] = [];
  if (event.ctrlKey || event.metaKey) modifiers.push("Ctrl");
  if (event.altKey) modifiers.push("Alt");
  if (event.shiftKey) modifiers.push("Shift");
  const key = keyName(event.code);
  if (!key) return { value: null, parts: modifiers, problem: null };
  const parts = [...modifiers, key];
  const onlyShift = modifiers.length === 1 && modifiers[0] === "Shift";
  if ((modifiers.length === 0 || onlyShift) && !standsAlone(key)) {
    return {
      value: null,
      parts,
      problem:
        "Use Ctrl ou Alt junto, ou uma tecla F. Senão ela para de digitar no jogo.",
    };
  }
  return { value: parts.join("+"), parts, problem: null };
}

/** The same combination whatever the spelling, for comparing. */
export function normalize(hotkey: string): string {
  const parts = hotkey
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);
  const mods = new Set<string>();
  let key = "";
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (["ctrl", "control", "commandorcontrol", "cmdorctrl"].includes(lower))
      mods.add("Ctrl");
    else if (["alt", "option"].includes(lower)) mods.add("Alt");
    else if (lower === "shift") mods.add("Shift");
    else key = keyName(part) ?? part;
  }
  return [...MODIFIERS.filter((mod) => mods.has(mod)), key.toUpperCase()].join(
    "+",
  );
}

/** "Ctrl+Shift+S" as separate keycaps. */
export function keycaps(hotkey: string): string[] {
  return normalize(hotkey)
    .split("+")
    .filter(Boolean)
    .map((part) =>
      part.length === 1 ? part : part.replace(/^NUMPAD/, "Num "),
    );
}
