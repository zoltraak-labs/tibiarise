/** A short message over the game. The window ignores the mouse. */
export function Toast() {
  const params = new URLSearchParams(window.location.search);
  const ok = params.get("ok") === "1";
  return (
    <div className={`toast ${ok ? "toast-ok" : "toast-error"}`} role="status">
      <span className="toast-mark" aria-hidden="true" />
      {params.get("msg")}
    </div>
  );
}
