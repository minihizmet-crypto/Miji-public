import type { SiteRow } from "../types";

const KEY = "mini_turso_history_owner";

function id() {
  // Authenticated accounts use a stable owner ID so history follows the account across devices.
  try {
    const googleUser = JSON.parse(localStorage.getItem("mini_ai_google_user") || "null");
    if (googleUser?.id) return `user-${googleUser.id}`;
  } catch {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("sb-") || !key.endsWith("-auth-token")) continue;
      const session = JSON.parse(localStorage.getItem(key) || "null");
      if (session?.user?.id) return `user-${session.user.id}`;
    }
  } catch {}
  // Guest history has no cross-device identity; keep only a random owner ID, not chat content.
  let value = localStorage.getItem(KEY);
  if (!value) {
    value = `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(KEY, value);
  }
  return value;
}

async function call(q = "", init: RequestInit = {}) {
  const response = await fetch(`/api/turso-history-v2?ownerId=${encodeURIComponent(id())}${q ? `&${q}` : ""}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data?.error || "Turso history unavailable");
  return data;
}

export async function getTursoHistoryV2() {
  const data = await call();
  return Array.isArray(data.chats) ? data.chats as SiteRow[] : [];
}

export async function putTursoHistoryV2(chats: SiteRow[]) {
  await call("", { method: "POST", body: JSON.stringify({ chats: chats.slice(0, 50) }) });
}

export async function wipeTursoHistoryV2() {
  await call("all=1", { method: "DELETE" });
}
