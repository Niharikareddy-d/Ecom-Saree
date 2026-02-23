import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

const w = window as unknown as { __SETTINGS_READY__?: Promise<void> };
(async () => {
  if (w.__SETTINGS_READY__) await w.__SETTINGS_READY__;
  createRoot(document.getElementById("root")!).render(<App />);
})();
