import { type LiveMember, useLive } from "../lib/companion";

const LABEL: Record<LiveMember["status"], string> = {
  online: "online",
  offline: "caiu",
  noCompanion: "sem companion",
};

/**
 * The party status over the game. It shows what the site reports; the drop
 * sound is played by the app itself. It reads nothing from the screen.
 */
export function LiveOverlay() {
  const [view] = useLive();

  if (!view) return null;
  const online = view.members.filter((m) => m.status === "online").length;

  return (
    <div
      className="live-overlay"
      style={{ opacity: view.opacity / 100 }}
      {...(view.locked ? {} : { "data-tauri-drag-region": true })}
    >
      <div className="live-head">
        <strong>Party Live</strong>
        <span className="mono">
          {online} de {view.members.length}
        </span>
      </div>
      <ul className="live-list">
        {view.members.map((member) => (
          <li key={member.name} className={`live-${member.status}`}>
            <span className="live-dot" aria-hidden="true" />
            <span className="live-name">{member.name}</span>
            <span className="live-state">{LABEL[member.status]}</span>
          </li>
        ))}
      </ul>
      {view.error === "offline" && (
        <p className="live-note">Sem conexão. Mostrando o último estado.</p>
      )}
      {view.error === "notInParty" && (
        <p className="live-note">Você não está mais nesta party.</p>
      )}
    </div>
  );
}
