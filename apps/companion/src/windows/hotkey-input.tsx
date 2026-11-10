import { useEffect, useRef, useState } from "react";
import { fromKeys, keycaps, normalize } from "../lib/hotkey";

type Props = {
  label: string;
  value: string | null;
  /** Saves the new combination, or null to turn it off. Throws to refuse. */
  onChange: (value: string | null) => Promise<void> | void;
  /** Combinations other features use, normalized, with who uses them. */
  taken?: Map<string, string>;
};

/**
 * A hotkey field: click it, press the keys, and it saves. Esc cancels and
 * the small x clears it. While recording it only listens to this page; the
 * app never reads keys typed anywhere else.
 */
export function HotkeyInput({ label, value, onChange, taken }: Props) {
  const [recording, setRecording] = useState(false);
  const [parts, setParts] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!recording) return;
    function onKey(event: KeyboardEvent) {
      event.preventDefault();
      event.stopPropagation();
      if (event.type === "keyup") {
        if (!event.ctrlKey && !event.altKey && !event.shiftKey) setParts([]);
        return;
      }
      if (event.code === "Escape") {
        setRecording(false);
        setProblem(null);
        return;
      }
      const pressed = fromKeys(event);
      setParts(pressed.parts);
      if (pressed.problem) {
        setProblem(pressed.problem);
        return;
      }
      if (!pressed.value) return;
      const owner = taken?.get(normalize(pressed.value));
      if (owner && (!value || normalize(value) !== normalize(pressed.value))) {
        setProblem(`Em uso: ${owner}.`);
        return;
      }
      setRecording(false);
      setProblem(null);
      Promise.resolve(onChange(pressed.value)).catch((reason) =>
        setProblem(String(reason)),
      );
    }
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
    };
  }, [recording, onChange, taken, value]);

  const shown = recording ? parts : value ? keycaps(value) : [];

  return (
    <div className="hotkey">
      <div className="hotkey-row">
        <button
          ref={button}
          type="button"
          aria-label={`${label}: ${value ? keycaps(value).join(" ") : "nenhum"}. Clique e aperte as teclas.`}
          className={`hotkey-field${recording ? " recording" : ""}${problem ? " problem" : ""}${!value && !recording ? " empty" : ""}`}
          onClick={() => {
            setParts([]);
            setProblem(null);
            setRecording(true);
          }}
          onBlur={() => setRecording(false)}
        >
          {shown.length > 0 ? (
            shown.map((part) => (
              <kbd key={part} className="keycap">
                {part}
              </kbd>
            ))
          ) : (
            <span>{recording ? "Aperte as teclas" : "Definir atalho"}</span>
          )}
          {recording && shown.length > 0 && !problem && (
            <span className="hotkey-more">…</span>
          )}
        </button>
        {value && !recording && (
          <button
            type="button"
            className="icon-button"
            aria-label={`Limpar ${label}`}
            onClick={() =>
              Promise.resolve(onChange(null)).catch((reason) =>
                setProblem(String(reason)),
              )
            }
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>
      {(recording || problem) && (
        <span className={`hotkey-help${problem ? " problem" : ""}`}>
          {problem ?? "Aperte a combinação · Esc cancela"}
        </span>
      )}
    </div>
  );
}
