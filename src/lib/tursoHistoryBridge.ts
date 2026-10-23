import type { SiteRow } from "../types";
import {
  getTursoHistoryV2,
  putTursoHistoryV2,
  wipeTursoHistoryV2,
} from "../services/tursoHistoryClientV2";

const HISTORY_KEYS = ["mini_ai_sites", "mini_sites", "mini_history"];
const memoryHistory = new Map<string, string>();

function isHistoryKey(key: string | null) {
  return !!key && (
    HISTORY_KEYS.some((prefix) => key.startsWith(prefix)) ||
    key.includes("sites_user_") ||
    key === "mini_ai_sites_guest"
  );
}

function currentHistoryKey() {
  try {
    const googleUser = JSON.parse(localStorage.getItem("mini_ai_google_user") || "null");
    if (googleUser?.id) return `mini_ai_sites_user_${googleUser.id}`;
  } catch {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("sb-") || !key.endsWith("-auth-token")) continue;
      const session = JSON.parse(localStorage.getItem(key) || "null");
      if (session?.user?.id) return `mini_ai_sites_user_${session.user.id}`;
    }
  } catch {}
  return "mini_ai_sites_guest";
}

let syncing = false;
let installed = false;

export async function hydrateTursoHistory() {
  if (syncing || typeof window === "undefined") return;
  syncing = true;
  try {
    const key = currentHistoryKey();
    const remote = await getTursoHistoryV2();
    const storage = Storage.prototype as any;
    const originalGetItem = storage.__miniOriginalGetItem || storage.getItem;
    const oldLocalRaw = originalGetItem.call(localStorage, key);
    let chats = remote;

    // Migrate existing browser history only if the cloud has no copy yet.
    if (!remote.length && oldLocalRaw) {
      try {
        const oldLocal = JSON.parse(oldLocalRaw);
        if (Array.isArray(oldLocal) && oldLocal.length) {
          await putTursoHistoryV2(oldLocal);
          chats = await getTursoHistoryV2();
        }
      } catch (error) {
        console.warn("Legacy history migration failed:", error);
        throw error;
      }
    }

    memoryHistory.set(key, JSON.stringify(chats));
    // Remove persisted chat history; only the in-memory view remains on this device.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const storedKey = localStorage.key(i);
      if (isHistoryKey(storedKey)) storage.__miniOriginalRemoveItem.call(localStorage, storedKey);
    }
  } catch (error) {
    // Do not fall back to persisted browser history; allow the rest of Mini to start.
    // The current history remains empty in memory until a successful cloud load.
    try { memoryHistory.set(currentHistoryKey(), "[]"); } catch {}
    console.error("Cloud history could not be loaded; history is unavailable until online:", error);
  } finally {
    syncing = false;
  }
}

export function installTursoHistoryBridge() {
  if (typeof window === "undefined" || installed) return;
  installed = true;

  const storage = Storage.prototype as any;
  const originalGetItem = storage.getItem;
  const originalSetItem = storage.setItem;
  const originalRemoveItem = storage.removeItem;
  storage.__miniOriginalGetItem = originalGetItem;
  storage.__miniOriginalRemoveItem = originalRemoveItem;

  storage.getItem = function (key: string) {
    if (isHistoryKey(key)) return memoryHistory.has(key) ? memoryHistory.get(key)! : null;
    return originalGetItem.call(this, key);
  };

  storage.setItem = function (key: string, value: string) {
    if (!isHistoryKey(key)) return originalSetItem.call(this, key, value);
    memoryHistory.set(key, value);
    if (syncing) return;
    try {
      const rows = JSON.parse(value) as SiteRow[];
      if (Array.isArray(rows)) {
        void putTursoHistoryV2(rows).catch((error) => {
          console.error("Cloud history save failed:", error);
          window.dispatchEvent(new CustomEvent("mini-cloud-history-error"));
        });
      }
    } catch {}
  };

  storage.removeItem = function (key: string) {
    if (!isHistoryKey(key)) return originalRemoveItem.call(this, key);
    memoryHistory.delete(key);
    if (!syncing) {
      void wipeTursoHistoryV2().catch((error) => {
        console.error("Cloud history delete failed:", error);
        window.dispatchEvent(new CustomEvent("mini-cloud-history-error"));
      });
    }
  };
}
