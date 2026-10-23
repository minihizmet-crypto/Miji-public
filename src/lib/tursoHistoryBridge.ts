import type { SiteRow } from "../types";
import {
  getTursoHistoryV2,
  putTursoHistoryV2,
  wipeTursoHistoryV2,
} from "../services/tursoHistoryClientV2";

const HISTORY_KEYS = ["mini_ai_sites", "mini_sites", "mini_history"];
const OWNER_KEY = "mini_turso_history_bridge_installed";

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
  return "mini_ai_sites_guest";
}

let syncing = false;

export async function hydrateTursoHistory() {
  if (syncing || typeof window === "undefined") return;
  syncing = true;
  try {
    const remote = await getTursoHistoryV2();
    const key = currentHistoryKey();
    if (remote.length) {
      localStorage.setItem(key, JSON.stringify(remote));
    } else {
      // Preserve and migrate any history that already exists in this browser.
      try {
        const local = JSON.parse(localStorage.getItem(key) || "[]") as SiteRow[];
        if (Array.isArray(local) && local.length) await putTursoHistoryV2(local);
      } catch {}
    }
  } catch (error) {
    console.warn("Turso history hydration skipped:", error);
  } finally {
    syncing = false;
  }
}

export function installTursoHistoryBridge() {
  if (typeof window === "undefined" || localStorage.getItem(OWNER_KEY) === "1") return;
  localStorage.setItem(OWNER_KEY, "1");

  const storage = Storage.prototype;
  const originalSetItem = storage.setItem;
  const originalRemoveItem = storage.removeItem;

  storage.setItem = function (key: string, value: string) {
    originalSetItem.call(this, key, value);
    if (syncing || !isHistoryKey(key)) return;
    try {
      const rows = JSON.parse(value) as SiteRow[];
      if (Array.isArray(rows)) {
        void putTursoHistoryV2(rows).catch((error) =>
          console.warn("Turso history save failed:", error)
        );
      }
    } catch {}
  };

  storage.removeItem = function (key: string) {
    originalRemoveItem.call(this, key);
    if (!syncing && isHistoryKey(key)) {
      void wipeTursoHistoryV2().catch((error) =>
        console.warn("Turso history delete failed:", error)
      );
    }
  };
}
