import { useCallback, useEffect, useState } from "react";
import { commands, formatGold, type Hunt } from "../../lib/companion";
import { PageHeader } from "../ui";

type Load =
  | { status: "loading" }
  | { status: "error"; reason: "offline" | "unauthorized" }
  | { status: "ready"; hunts: Hunt[] };

function when(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function duration(minutes: number | null) {
  if (minutes === null) return "—";
  const hours = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  return hours > 0 ? `${hours}h${rest}` : `${minutes} min`;
}

/** The hunts the account saved lately, from copied analysers and the site. */
export function HuntsPage() {
  const [load, setLoad] = useState<Load>({ status: "loading" });

  const refresh = useCallback(() => {
    setLoad({ status: "loading" });
    commands.hunts().then(
      (hunts) => setLoad({ status: "ready", hunts }),
      (error) =>
        setLoad({
          status: "error",
          reason: error === "unauthorized" ? "unauthorized" : "offline",
        }),
    );
  }, []);

  // The page mounts each time it is opened, so it reads the list then.
  useEffect(refresh, [refresh]);

  return (
    <>
      <PageHeader
        title="Hunts"
        lead="As hunts que você salvou copiando o Party Hunt Analyser."
      >
        <button
          type="button"
          className="button ghost"
          onClick={refresh}
          disabled={load.status === "loading"}
        >
          Atualizar
        </button>
      </PageHeader>

      <section className="card" aria-label="Hunts salvas">
        {load.status === "loading" && <p className="empty">Carregando…</p>}
        {load.status === "error" && (
          <p className="empty">
            {load.reason === "unauthorized"
              ? "Este computador foi desconectado da sua conta."
              : "Não deu para buscar as hunts. Confira a conexão e tente de novo."}
          </p>
        )}
        {load.status === "ready" && load.hunts.length === 0 && (
          <p className="empty">
            Nenhuma hunt salva ainda. Copie o Party Hunt Analyser no Tibia e o
            Companion pergunta se quer salvar.
          </p>
        )}
        {load.status === "ready" && load.hunts.length > 0 && (
          <ul className="events">
            {load.hunts.map((hunt) => (
              <li key={`${hunt.kind}-${hunt.id}`} className="event hunt">
                <time>{when(hunt.huntDate)}</time>
                <span className="event-main">
                  <span className="event-title">{hunt.name}</span>
                  <span className="event-character">
                    {hunt.kind === "party" ? "Party" : "Solo"} · {hunt.where} ·{" "}
                    {duration(hunt.durationMinutes)}
                  </span>
                </span>
                <span
                  className={`hunt-balance${hunt.balance < 0 ? " neg" : ""}`}
                >
                  {formatGold(hunt.balance)} gp
                </span>
                <button
                  type="button"
                  className="button ghost"
                  onClick={() => commands.openSite(hunt.path)}
                >
                  Ver no site
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
