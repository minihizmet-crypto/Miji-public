import type { SiteRow } from "../types";
import { clearTursoChatHistory, deleteTursoChatHistory, loadTursoChatHistory, saveTursoChatHistory } from "../services/chatHistoryService";

const SITE_KEYS = ["mini_ai_sites", "mini_sites", "mini_history"];

function isHistoryKey(key: string | null) {
  return !!key && (SITE_KEYS.some((prefix) => key.startsWith(prefix)) || key.includes("sites_user_") || key === "mini_ai_sites_guest");
}

function currentHistoryKey(): string {
  try {
    const google = JSON.parse(localStorage.getItem("mini_ai_google_user") || "null");
    if (google?.id) return `mini_ai_sites_user_${google.id}`;
  } catch {}
  return localStorage.getItem("mini_ai_guest_mode") === "1" ? "mini_ai_sites_guest" : "mini_ai_sites_guest";
}

let syncing = false;

export async function hydrateTursoHistory() {
  if (syncing) return;
  syncing = true;
  try {
    const chats = await loadTursoChatHistory();
    if (chats.length) {
      localStorage.setItem(currentHistoryKey(), JSON.stringify(chats));
    }
  } catch (error) {
    console.warn("Turso history hydration skipped:", error);
  } finally {
    syncing = false;
  }
}

export function installTursoHistoryBridge() {
  if (typeof window === "undefined") return;
  const storage = Storage.prototype;
  const originalSetItem = storage.setItem;
  const originalRemoveItem = storage.removeItem;
  const originalClear = storage.clear;

  storage.setItem = function (key: string, value: string) {
    originalSetItem.call(this, key, value);
    if (!syncing && isHistoryKey(key)) {
      try {
        const rows = JSON.parse(value) as SiteRow[];
        if (Array.isArray(rows)) rows.slice(0, 50).forEach((row) => void saveTursoChatHistory(row));
      } catch {}
    }
  };

  storage.removeItem = function (key: string) {
    originalRemoveItem.call(this, key);
    if (!syncing && isHistoryKey(key)) {
      void deleteTursoChatHistory(key);
    }
  };

  storage.clear = function () {
    originalClear.call(this);
    if (!syncing) void clearTursoChatHistory();
  };
}
