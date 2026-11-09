import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { HuntPopup } from "./windows/hunt-popup";
import { LiveOverlay } from "./windows/live-overlay";
import { MainWindow } from "./windows/main";
import { MirrorWindow } from "./windows/mirror";
import { Picker } from "./windows/picker";
import { Snip } from "./windows/snip";
import { TimersOverlay } from "./windows/timers-overlay";
import { Toast } from "./windows/toast";

const view = new URLSearchParams(window.location.search).get("view");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {view === "hunt" ? (
      <HuntPopup />
    ) : view === "mirror" ? (
      <MirrorWindow />
    ) : view === "picker" ? (
      <Picker />
    ) : view === "live" ? (
      <LiveOverlay />
    ) : view === "timers" ? (
      <TimersOverlay />
    ) : view === "snip" ? (
      <Snip />
    ) : view === "toast" ? (
      <Toast />
    ) : (
      <MainWindow />
    )}
  </StrictMode>,
);
