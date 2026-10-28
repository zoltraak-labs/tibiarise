import { listen } from "@tauri-apps/api/event";
import { parseSessionData } from "@tibiarise/shared/utils";
import { useEffect, useMemo, useState } from "react";
import { commands, formatGold, type HuntOffer } from "../lib/companion";
import { Mark } from "./mark";

const errors: Record<string, string> = {
  forbidden: "Você não faz parte dessa party.",
  invalid: "O TibiaRise não aceitou esse texto como sessão.",
  unauthorized: "O app foi desconectado da sua conta.",
  offline: "Sem conexão. Tente de novo em instantes.",
};

/** "Save this hunt?" — opened by the Rust side when a session is copied. */
export function HuntPopup() {
  const [offer, setOffer] = useState<HuntOffer | null>(null);
  const [partyId, setPartyId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = () =>
      commands.getHunt().then((next) => {
        setOffer(next);
        setError(null);
        setPartyId(
          (current) => current || next.lastPartyId || next.parties[0]?.id || "",
        );
      });
    load();
    const unlisten = listen("state-changed", load);
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);

  const session = useMemo(() => {
    if (!offer?.raw) return null;
    const parsed = parseSessionData(offer.raw);
    return typeof parsed === "string" ? null : parsed;
  }, [offer?.raw]);

  // Text the shared parser rejects closes the popup without a word (CLIP-02).
  useEffect(() => {
    if (offer && !session) commands.dismissHunt();
  }, [offer, session]);

  if (!offer || !session) return null;

  const save = () => {
    setSaving(true);
    setError(null);
    commands.saveHunt(partyId).catch((reason: string) => {
      setError(errors[reason] ?? errors.offline);
      setSaving(false);
    });
  };

  return (
    <main className="popup">
      <header className="brand">
        <Mark size={22} />
        <span>Salvar esta hunt?</span>
      </header>

      <section className="hunt-summary">
        <p className="muted mono">
          {session.dateFrom} → {session.dateTo} · {session.duration}
        </p>
        <dl className="totals">
          <div>
            <dt>Loot</dt>
            <dd className="mono">{formatGold(session.totalLoot)}</dd>
          </div>
          <div>
            <dt>Supplies</dt>
            <dd className="mono">{formatGold(session.totalSupplies)}</dd>
          </div>
          <div>
            <dt>Balance</dt>
            <dd
              className={`mono ${session.totalBalance < 0 ? "negative" : "positive"}`}
            >
              {formatGold(session.totalBalance)}
            </dd>
          </div>
        </dl>
        <ul className="players">
          {session.players.map((player) => (
            <li key={player.name}>
              <span>{player.name}</span>
              <span
                className={`mono ${player.balance < 0 ? "negative" : "positive"}`}
              >
                {formatGold(player.balance)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {offer.parties.length === 0 ? (
        <p className="notice">
          Você ainda não tem uma party no TibiaRise. Crie uma no site para
          salvar sessões.
        </p>
      ) : (
        <label className="field">
          <span className="row-label">Party</span>
          <select
            value={partyId}
            onChange={(event) => setPartyId(event.target.value)}
          >
            {offer.parties.map((party) => (
              <option key={party.id} value={party.id}>
                {party.name} · {party.memberCount}{" "}
                {party.memberCount === 1 ? "membro" : "membros"}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="notice warn">{error}</p>}

      <div className="actions">
        <button
          className="button ghost"
          disabled={saving}
          onClick={() => commands.dismissHunt()}
        >
          Ignorar
        </button>
        <button
          className="button primary"
          disabled={saving || !partyId}
          onClick={save}
        >
          {saving ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </main>
  );
}
