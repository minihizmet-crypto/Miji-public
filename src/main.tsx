import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initializeSecurityGuard } from "./lib/securityGuard";
import { initNotifications } from "./lib/Notifications";
import { hydrateTursoHistory, installTursoHistoryBridge } from "./lib/tursoHistoryBridge";

initializeSecurityGuard();
installTursoHistoryBridge();

// Bildirimler yalnızca kullanıcı etkinleştirdiyse başlar (izin penceresi/karşılama bildirimi yok)
if (typeof window !== "undefined" && "Notification" in window) {
  window.addEventListener("load", () => { setTimeout(initNotifications, 800); });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}

// Geçmişi uygulama açılmadan önce yükle; Turso ulaşılamazsa uygulama yine açılır.
async function startApp() {
  await hydrateTursoHistory();
  createRoot(document.getElementById("root")!).render(<App />);
}
void startApp();
