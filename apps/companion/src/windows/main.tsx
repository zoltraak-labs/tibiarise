import { useCompanionState } from "../lib/companion";
import { Mark } from "./mark";
import { Pairing } from "./pairing";
import { Status } from "./status";

export function MainWindow() {
  const [state, setState] = useCompanionState();

  if (!state || state.phase === "starting") {
    return (
      <main className="center">
        <Mark size={40} />
        <p className="muted">Conectando ao TibiaRise…</p>
      </main>
    );
  }
  if (state.phase === "pairing") return <Pairing state={state} />;
  return <Status state={state} onState={setState} />;
}
