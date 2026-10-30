import { listen } from "@tauri-apps/api/event";
import {
  applyPlayerMappings,
  calculateTransfers,
  extractSessionData,
  getAvailableMappingDestinations,
  isMappingDestination,
  parseSessionData,
  type SessionData,
  transferCommand,
} from "@tibiarise/shared/utils";
import { useEffect, useMemo, useState } from "react";
import { commands, formatGold, type HuntOffer } from "../lib/companion";
import { Mark } from "./mark";

const errors: Record<string, string> = {
  invalid: "O TibiaRise não aceitou esse texto como sessão.",
  unauthorized: "O app foi desconectado da sua conta.",
  offline: "Sem conexão. Tente de novo em instantes.",
};

const partyErrors: Record<string, string> = {
  ...errors,
  forbidden: "Você não faz parte dessa party.",
};

const soloErrors: Record<string, string> = {
  ...errors,
  forbidden: "Esse personagem não é verificado na sua conta.",
  priceUnavailable:
    "O preço do Tibia Coin está indisponível agora. Tente de novo, ou salve com 0 wildcards e boosts.",
};

type SoloSession = NonNullable<ReturnType<typeof extractSessionData>>;

function useSaving(messages: Record<string, string>) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = (save: () => Promise<unknown>) => {
    setSaving(true);
    setError(null);
    save().catch((reason: string) => {
      setError(messages[reason] ?? messages.offline);
      setSaving(false);
    });
  };
  return { saving, error, run };
}

function Actions({
  saving,
  canSave,
  onSave,
}: {
  saving: boolean;
  canSave: boolean;
  onSave: () => void;
}) {
  return (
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
        disabled={saving || !canSave}
        onClick={onSave}
      >
        {saving ? "Salvando…" : "Salvar"}
      </button>
    </div>
  );
}

/** Who pays whom to even out the party, one copyable command per transfer. */
function Transfers({ session }: { session: SessionData }) {
  const [copied, setCopied] = useState<number | null>(null);
  const [grouping, setGrouping] = useState(false);
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [expenses, setExpenses] = useState<Record<string, number>>({});

  // Characters played by the same person count as one participant: the
  // balance of each one is added to the character it is counted under.
  const { transfers, profitEach } = useMemo(() => {
    const merged = applyPlayerMappings(
      session.players,
      grouping ? mappings : undefined,
    );
    return calculateTransfers(
      merged.map((player) => ({
        ...player,
        balance: player.balance - (expenses[player.name] || 0),
      })),
    );
  }, [session.players, grouping, mappings, expenses]);

  const names = useMemo(
    () =>
      applyPlayerMappings(session.players, grouping ? mappings : undefined).map(
        (player) => player.name,
      ),
    [session.players, grouping, mappings],
  );

  const setMapping = (source: string, destination: string) =>
    setMappings((current) => {
      const next = { ...current };
      if (destination === source) delete next[source];
      else next[source] = destination;
      return next;
    });

  const copy = (command: string, index: number) => {
    navigator.clipboard
      .writeText(command)
      .then(() => {
        setCopied(index);
        setTimeout(() => setCopied(null), 1800);
      })
      .catch(() => {});
  };

  return (
    <section className="transfers">
      <p className="row-label">
        Transfers · cada um fica com{" "}
        <span className="mono">{formatGold(profitEach)}</span>
      </p>
      {transfers.length === 0 ? (
        <p className="muted">Ninguém precisa transferir.</p>
      ) : (
        <ul className="players">
          {transfers.map((transfer, index) => (
            <li key={`${transfer.from}-${transfer.to}`}>
              <span className="transfer-who">
                <strong>{transfer.from}</strong> → {transfer.to}
                <code className="mono">{transferCommand(transfer)}</code>
              </span>
              <button
                className="button ghost"
                onClick={() => copy(transferCommand(transfer), index)}
              >
                {copied === index ? "Copiado" : "Copiar"}
              </button>
            </li>
          ))}
        </ul>
      )}

      <details className="advanced">
        <summary>Avançado</summary>
        <label className="check">
          <input
            type="checkbox"
            checked={grouping}
            onChange={(event) => {
              setGrouping(event.target.checked);
              if (!event.target.checked) setMappings({});
            }}
          />
          <span>
            Agrupar personagens
            <small className="muted">
              Redireciona o balance de um personagem para outro, para quem joga
              com mais de um na party.
            </small>
          </span>
        </label>
        {grouping && (
          <ul className="players">
            {session.players.map((player) => (
              <li key={player.name}>
                <span>{player.name}</span>
                <select
                  aria-label={`Contabilizar ${player.name} em`}
                  value={mappings[player.name] || player.name}
                  disabled={isMappingDestination(player.name, mappings)}
                  onChange={(event) =>
                    setMapping(player.name, event.target.value)
                  }
                >
                  <option value={player.name}>Próprio (separado)</option>
                  {getAvailableMappingDestinations(
                    session.players,
                    mappings,
                    player.name,
                  ).map((destination) => (
                    <option key={destination.name} value={destination.name}>
                      {destination.name}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        )}

        <p className="row-label">Gastos extras (gp)</p>
        <ul className="players">
          {names.map((name) => (
            <li key={name}>
              <span>{name}</span>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                placeholder="0"
                aria-label={`Gasto extra de ${name}`}
                value={expenses[name] || ""}
                onChange={(event) => {
                  const value = parseInt(event.target.value, 10);
                  setExpenses((current) => ({
                    ...current,
                    [name]: Number.isNaN(value) ? 0 : Math.max(0, value),
                  }));
                }}
              />
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/**
 * The hunt name, with a box to keep it: a kept name is filled in the next
 * time a session is copied, until the player changes it.
 */
function HuntNameField({
  name,
  preferred,
  placeholder,
  onName,
  onPreferred,
}: {
  name: string;
  preferred: boolean;
  placeholder: string;
  onName: (name: string) => void;
  onPreferred: (preferred: boolean) => void;
}) {
  return (
    <div className="name-field">
      <label className="field">
        <span className="row-label">Nome da hunt</span>
        <input
          type="text"
          maxLength={255}
          placeholder={placeholder}
          value={name}
          onChange={(event) => onName(event.target.value)}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={preferred}
          disabled={!name.trim()}
          onChange={(event) => onPreferred(event.target.checked)}
        />
        <span>Usar sempre este nome</span>
      </label>
    </div>
  );
}

function PartyForm({
  offer,
  session,
}: {
  offer: HuntOffer;
  session: SessionData;
}) {
  const [partyId, setPartyId] = useState(offer.defaultPartyId ?? "");
  const [huntName, setHuntName] = useState(offer.preferredPartyHuntName ?? "");
  const [preferred, setPreferred] = useState(
    Boolean(offer.preferredPartyHuntName),
  );
  const { saving, error, run } = useSaving(partyErrors);

  return (
    <>
      <header className="brand">
        <Mark size={22} />
        <span>Salvar esta hunt na party?</span>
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

      <Transfers session={session} />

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

      <HuntNameField
        name={huntName}
        preferred={preferred}
        placeholder={`Hunt ${session.dateFrom.slice(0, 10)}`}
        onName={setHuntName}
        onPreferred={setPreferred}
      />

      {error && <p className="notice warn">{error}</p>}

      <Actions
        saving={saving}
        canSave={Boolean(partyId)}
        onSave={() =>
          run(() =>
            commands.saveHunt(
              partyId,
              huntName.trim() || null,
              preferred && Boolean(huntName.trim()),
            ),
          )
        }
      />
    </>
  );
}

// Same bounds as the site's profit form and the route.
const MAX_WILDCARDS = 1_000;
const MAX_BOOST_COINS = 100_000;

function countValue(text: string, max: number) {
  const value = Number(text);
  return Number.isInteger(value) && value >= 0 && value <= max ? value : null;
}

function SoloForm({
  offer,
  session,
}: {
  offer: HuntOffer;
  session: SoloSession;
}) {
  const [character, setCharacter] = useState(offer.defaultCharacter ?? "");
  const [huntName, setHuntName] = useState(offer.preferredSoloHuntName ?? "");
  const [preferred, setPreferred] = useState(
    Boolean(offer.preferredSoloHuntName),
  );
  const [wildcards, setWildcards] = useState("0");
  const [boosts, setBoosts] = useState("0");
  const { saving, error, run } = useSaving(soloErrors);

  const preyWildcards = countValue(wildcards, MAX_WILDCARDS);
  const boostTibiaCoins = countValue(boosts, MAX_BOOST_COINS);
  const balance = Number(session.grossProfit);
  const hours = Math.floor(session.duration / 60);
  const minutes = String(session.duration % 60).padStart(2, "0");

  return (
    <>
      <header className="brand">
        <Mark size={22} />
        <span>Salvar no profit?</span>
      </header>

      <section className="hunt-summary">
        <p className="muted mono">
          {session.date} · {hours}h{minutes}
        </p>
        <dl className="totals single">
          <div>
            <dt>Balance</dt>
            <dd className={`mono ${balance < 0 ? "negative" : "positive"}`}>
              {formatGold(balance)}
            </dd>
          </div>
        </dl>
      </section>

      {offer.characters.length === 0 ? (
        <p className="notice">
          Você ainda não tem um personagem verificado. Verifique um no site para
          salvar o profit.
        </p>
      ) : (
        <div className="form-grid">
          <label className="field">
            <span className="row-label">Personagem</span>
            <select
              value={character}
              onChange={(event) => setCharacter(event.target.value)}
            >
              {offer.characters.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <HuntNameField
            name={huntName}
            preferred={preferred}
            placeholder={`Hunt ${session.date}`}
            onName={setHuntName}
            onPreferred={setPreferred}
          />
          <div className="field-row">
            <label className="field">
              <span className="row-label">Prey Wildcards</span>
              <input
                type="number"
                min={0}
                max={MAX_WILDCARDS}
                step={1}
                inputMode="numeric"
                value={wildcards}
                onChange={(event) => setWildcards(event.target.value)}
              />
            </label>
            <label className="field">
              <span className="row-label">Tibia Coins em boosts</span>
              <input
                type="number"
                min={0}
                max={MAX_BOOST_COINS}
                step={1}
                inputMode="numeric"
                value={boosts}
                onChange={(event) => setBoosts(event.target.value)}
              />
            </label>
          </div>
          <p className="row-detail">
            Wildcards e boosts são descontados do lucro pelo preço do Tibia Coin
            no mundo do personagem.
          </p>
        </div>
      )}

      {error && <p className="notice warn">{error}</p>}

      <Actions
        saving={saving}
        canSave={
          Boolean(character) &&
          preyWildcards !== null &&
          boostTibiaCoins !== null
        }
        onSave={() =>
          run(() =>
            commands.saveProfit({
              character,
              huntName: huntName.trim() || null,
              preyWildcards: preyWildcards ?? 0,
              boostTibiaCoins: boostTibiaCoins ?? 0,
              preferred: preferred && Boolean(huntName.trim()),
            }),
          )
        }
      />
    </>
  );
}

/** "Save this hunt?" — opened by the Rust side when a session is copied. */
export function HuntPopup() {
  const [offer, setOffer] = useState<HuntOffer | null>(null);

  useEffect(() => {
    const load = () => commands.getHunt().then(setOffer);
    load();
    const unlisten = listen("state-changed", load);
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);

  const party = useMemo(() => {
    if (offer?.kind !== "party" || !offer.raw) return null;
    const parsed = parseSessionData(offer.raw);
    return typeof parsed === "string" ? null : parsed;
  }, [offer?.kind, offer?.raw]);

  const solo = useMemo(() => {
    if (offer?.kind !== "solo" || !offer.raw) return null;
    const parsed = extractSessionData(offer.raw);
    return parsed && !parsed.party ? parsed : null;
  }, [offer?.kind, offer?.raw]);

  // Text the shared parsers reject closes the popup without a word (CLIP-02).
  useEffect(() => {
    if (offer && !party && !solo) commands.dismissHunt();
  }, [offer, party, solo]);

  if (!offer) return null;
  return (
    <main className="popup">
      {party && <PartyForm key={offer.raw} offer={offer} session={party} />}
      {solo && <SoloForm key={offer.raw} offer={offer} session={solo} />}
    </main>
  );
}
