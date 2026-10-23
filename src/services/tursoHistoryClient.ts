import type { SiteRow } from "../types";

const key = "mini_turso_history_owner";
const id = () => {
  let value = localStorage.getItem(key);
  if (!value) { value = `${Date.now()}-${Math.random().toString(36).slice(2)}`; localStorage.setItem(key, value); }
  return value;
};

async function call(query = "", init: RequestInit = {}) {
  const ownerId = id();
  const response = await fetch(`/api/turso-history?ownerId=${encodeURIComponent(ownerId)}${query ? `&${query}` : ""}`, { ...init, headers: { "Content-Type": "application/json", ...(init.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Turso history unavailable");
  return data;
}

export async function getTursoHistory(): Promise<SiteRow[]> { const data = await call(); return Array.isArray(data.chats) ? data.chats : []; }
export async function putTursoHistory(chats: SiteRow[]): Promise<void> { await call("", { method: "POST", body: JSON.stringify({ chats: chats.slice(0, 50) }) }); }
export async function removeTursoHistory(id: string): Promise<void> { await call(`id=${encodeURIComponent(id)}`, { method: "DELETE" }); }
export async function wipeTursoHistory(): Promise<void> { await call("all=1", { method: "DELETE" }); }
