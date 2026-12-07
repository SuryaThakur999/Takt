import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource/inter/800.css";
import "@fontsource/inter/900.css";
import "./styles/index.css";
import App from "./app/App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline shell: only where the manifest link exists, which is the hosted multi-file build.
if (
  "serviceWorker" in navigator &&
  window.isSecureContext &&
  location.protocol !== "file:" &&
  document.querySelector("link[data-pwa]")
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
