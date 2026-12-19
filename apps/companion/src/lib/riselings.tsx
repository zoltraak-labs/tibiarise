import { useEffect, useState } from "react";
import { commands, type EventType, type Pet } from "./companion";
import { STRIPS } from "./riselings.generated";

const SHOW_PET_KEY = "tibiarise-companion-show-pet";

/**
 * "Mostrar o pet": default on. The tray (Rust) needs it too, so each change is
 * sent to the app, and so is the saved choice when a window opens, which
 * carries over what 0.4.0 kept only in the web view.
 */
export function useShowPet(): [boolean, (show: boolean) => void] {
  const [show, setShow] = useState(() => {
    try {
      return localStorage.getItem(SHOW_PET_KEY) !== "off";
    } catch {
      return true;
    }
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the choice made before this window opened
  useEffect(() => {
    commands.setShowPet(show).catch(() => {});
  }, []);
  const update = (value: boolean) => {
    setShow(value);
    commands.setShowPet(value).catch(() => {});
    try {
      localStorage.setItem(SHOW_PET_KEY, value ? "on" : "off");
    } catch {
      // Private storage: the choice lasts until the window closes.
    }
  };
  return [show, update];
}

const BODY: Record<string, number> = { baby: 0, young: 1, adult: 2 };

/** Strip key for a pet's body in a mood, or its idle when the art is missing. */
export function petStrip(pet: Pet, mood?: string): string {
  const body = pet.aura ? 3 : (BODY[pet.stage] ?? 0);
  const idle = `idle_${pet.species}_${body}`;
  const key =
    mood && mood !== "normal" ? `mood_${mood}_${pet.species}_${body}` : idle;
  return key in STRIPS ? key : idle in STRIPS ? idle : pet.sprite;
}

/** A strip played in a window of whole 32 px cells. Still when motion is reduced. */
export function Sprite({
  strip,
  size = 64,
  label = "",
}: {
  strip: string;
  size?: 32 | 64 | 128;
  label?: string;
}) {
  const info = STRIPS[strip];
  if (!info) return null;
  const decorative = label === "";
  return (
    <span
      className="rl-window"
      style={{ width: size * info.cellsWide, height: size * info.cellsHigh }}
      {...(decorative
        ? { "aria-hidden": true as const }
        : { role: "img" as const, "aria-label": label })}
    >
      {/* biome-ignore lint/performance/noImgElement: a strip is sliced by CSS */}
      <img
        className="rl-strip"
        src={`/riselings/${strip}.png`}
        alt=""
        draggable={false}
        style={{
          width: `${info.frames * 100}%`,
          animationDuration: `${(info.frames * info.tick) / 1000}s`,
          animationTimingFunction: `steps(${info.frames})`,
        }}
      />
    </span>
  );
}

const THIRTY_MINUTES = 30 * 60 * 1000;

/**
 * The pet's reaction in the status window: napping while the 30 minute
 * no-screenshot warning stands, holding the trophy for 30 minutes after a
 * boss, the account's mood otherwise.
 */
export function petReaction(
  pet: Pet,
  recent: Array<{ type: EventType; occurredAt: string }>,
  noScreenshots: boolean,
  now = Date.now(),
): string {
  if (noScreenshots) return "cochilando";
  const boss = recent.find(
    (event) =>
      event.type === "BOSS_DEFEATED" &&
      now - Date.parse(event.occurredAt) < THIRTY_MINUTES,
  );
  return boss ? "trofeu" : pet.mood;
}

export function usePetNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
