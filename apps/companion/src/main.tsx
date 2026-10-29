import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { HuntPopup } from "./windows/hunt-popup";
import { MainWindow } from "./windows/main";

const view = new URLSearchParams(window.location.search).get("view");

createRoot(document.getElementById("root")!).render(
  <StrictMode>{view === "hunt" ? <HuntPopup /> : <MainWindow />}</StrictMode>,
);
