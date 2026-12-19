import { useEffect, useState } from "react";
import { commands, type UiState } from "../lib/companion";
import { Sprite } from "../lib/riselings";
import { Mark } from "./mark";

function useSecondsLeft(expiresAt: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!expiresAt) return 0;
  return Math.max(0, Math.round((Date.parse(expiresAt) - now) / 1000));
}

export function Pairing({ state }: { state: UiState }) {
  const secondsLeft = useSecondsLeft(state.pairingExpiresAt);
  // The server sends "XXXX-XXXX"; the gap replaces the hyphen.
  const code = (state.pairingCode ?? "").replace("-", "");
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");

  return (
    <main className="pairing">
      <header className="brand">
        <Mark />
        <span>tibiarise Companion</span>
      </header>

      <section className="pairing-body">
        <div className="pairing-faisca">
          <Sprite strip="faisca_fala" size={64} label="A Faísca" />
        </div>
        <h1 className="display">Conecte à sua conta</h1>
        <p className="muted">
          No site, abra <strong>Minha conta › Companion</strong> e digite este
          código.
        </p>

        <output className="code" aria-label={`Código ${code}`}>
          <span>{code.slice(0, 4)}</span>
          <span className="code-gap" />
          <span>{code.slice(4)}</span>
        </output>

        <p className="waiting">
          <span className="spinner" aria-hidden="true" />
          {secondsLeft > 0
            ? `Aguardando confirmação · expira em ${minutes}:${seconds}`
            : "Gerando um novo código…"}
        </p>

        <button
          className="button primary"
          onClick={() => commands.openSite("/dashboard/companion")}
        >
          Abrir Minha conta › Companion
        </button>
      </section>

      {state.hint === "offline" && (
        <p className="notice warn">
          Sem conexão com o tibiarise. Tentando de novo…
        </p>
      )}

      <footer className="footnote">
        O app só lê a pasta de screenshots do Tibia e o texto que você copia do
        Party Hunt Analyser. Ele nunca mexe no cliente.
      </footer>
    </main>
  );
}
