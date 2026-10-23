import type { SiteRow } from "../types";
import { getTursoHistory, putTursoHistory, wipeTursoHistory } from "../services/tursoHistoryClient";

const SITE_KEYS = ["mini_ai_sites", "mini_sites", "mini_history"];
const isHistoryKey = (key: string | null) => !!key && (SITE_KEYS.some((prefix) => key.startsWith(prefix)) || key.includes("sites_user_") || key === "mini_ai_sites_guest");
const currentKey = () => {
  try { const google = JSON.parse(localStorage.getItem("mini_ai_google_user") || "null"); if (google?.id) return `mini_ai_sites_user_${google.id}`; } catch {}
  return "mini_ai_sites_guest";
};
let syncing = false;

export async function hydrateTursoHistory() {
  if (syncing) return;
  syncing = true;
  try {
    const chats = await getTursoHistory();
    if (chats.length) localStorage.setItem(currentKey(), JSON.stringify(chats));
  } catch (error) { console.warn("Turso history hydration skipped:", error); }
  finally { syncing = false; }
}

export function installTursoHistoryBridge() {
  if (typeof window === "undefined") return;
  const storage = Storage.prototype;
  const set = storage.setItem;
  const remove = storage.removeItem;
  const clear = storage.clear;
  storage.setItem = function (key: string, value: string) {
    set.call(this, key, value);
    if (!syncing && isHistoryKey(key)) {
      try { const rows = JSON.parse(value) as SiteRow[]; if (Array.isArray(rows)) void putTursoHistory(rows); } catch {}
    }
  };
  storage.removeItem = function (key: string) {
    remove.call(this, key);
    if (!syncing && isHistoryKey(key)) void wipeTursoHistory();
  };
  storage.clear = function () {
    clear.call(this);
    if (!syncing) void wipeTursoHistory();
  };
}

if (typeof window !== "undefined") {
  installTursoHistoryBridge();
  void hydrateTursoHistory();
}
