import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "allo-font";
import "./styles.css";
import { Editor } from "./windows/editor";
import { HuntPopup } from "./windows/hunt-popup";
import { LiveOverlay } from "./windows/live-overlay";
import { MainWindow } from "./windows/main";
import { MirrorWindow } from "./windows/mirror";
import { Snip } from "./windows/snip";
import { TimersOverlay } from "./windows/timers-overlay";
import { Toast } from "./windows/toast";

const view = new URLSearchParams(window.location.search).get("view");

function render() {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      {view === "hunt" ? (
        <HuntPopup />
      ) : view === "mirror" ? (
        <MirrorWindow />
      ) : view === "editor" ? (
        <Editor />
      ) : view === "timers" ? (
        <TimersOverlay />
      ) : view === "live" ? (
        <LiveOverlay />
      ) : view === "snip" ? (
        <Snip />
      ) : view === "toast" ? (
        <Toast />
      ) : (
        <MainWindow />
      )}
    </StrictMode>,
  );
}

// In a plain browser during development, a fake Rust side stands in so the
// windows can be clicked through (src/dev/mock-tauri.ts). Never in a build.
if (import.meta.env.DEV && !("__TAURI_INTERNALS__" in window)) {
  import("./dev/mock-tauri").then(render);
} else {
  render();
}
