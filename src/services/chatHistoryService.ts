import type { SiteRow } from "../types";

const OWNER_KEY = "mini_turso_history_owner";

function getOwnerId(): string {
  let id = localStorage.getItem(OWNER_KEY);
  if (!id) {
    id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(OWNER_KEY, id);
  }
  return id;
}

async function request(query = "", init: RequestInit = {}) {
  const ownerId = getOwnerId();
  const url = `/api/chat-history?ownerId=${encodeURIComponent(ownerId)}${query ? `&${query}` : ""}`;
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Sohbet geçmişi kullanılamıyor.");
  return data;
}

export async function loadTursoChatHistory(): Promise<SiteRow[]> {
  const data = await request();
  return Array.isArray(data?.chats) ? data.chats : [];
}

export async function replaceTursoChatHistory(chats: SiteRow[]): Promise<void> {
  await request("", { method: "POST", body: JSON.stringify({ chats: chats.slice(0, 50), replace: true }) });
}

export async function deleteTursoChatHistory(id: string): Promise<void> {
  await request(`id=${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function clearTursoChatHistory(): Promise<void> {
  await request("all=1", { method: "DELETE" });
}
