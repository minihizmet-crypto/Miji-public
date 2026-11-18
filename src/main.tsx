import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initializeSecurityGuard } from "./lib/securityGuard";
import { initNotifications } from "./lib/Notifications";

initializeSecurityGuard();
// Dark theme için DOMContentLoaded event listener
document.addEventListener("DOMContentLoaded", () => {
  document.body.classList.add("dark");
});

// Uygulama açılışında bildirim sistemini başlat (izin ister + deneme bildirimi gönderir)
if (typeof window !== "undefined" && "Notification" in window) {
  window.addEventListener("load", () => { setTimeout(initNotifications, 800); });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}

createRoot(document.getElementById("root")!).render(<App />);

// Build trigger - 1795007103
// Production ready - 1795007981
