import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

// iPhones show a press (:active in index.css) only on a page that listens for touches.
document.addEventListener("touchstart", () => {}, { passive: true });
// The stitch of a pressed button is drawn in by 3px on every side, so its scale depends on the button's size.
document.addEventListener("pointerdown", (e) => {
  const sewn = (e.target as Element | null)?.closest?.<HTMLElement>(".sewn");
  if (!sewn?.offsetWidth) return;
  sewn.style.setProperty("--sx", String(1 - 6 / (sewn.offsetWidth - 10)));
  sewn.style.setProperty("--sy", String(1 - 6 / (sewn.offsetHeight - 10)));
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
