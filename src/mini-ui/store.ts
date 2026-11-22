import { useSyncExternalStore } from "react";

export type ChatMsg = { id: string; role: "user" | "assistant"; text: string; at: number };
export type Chat = { id: string; title: string; pinned?: boolean; project?: string | null; msgs: ChatMsg[]; updated: number };
export type Project = { id: string; name: string };
export type Effort = "Düşük" | "Orta" | "Yüksek" | "Ekstra yüksek" | "Maksimum";
export type Settings = {
  theme: "system" | "light" | "dark";
  uiFont: "default" | "system";
  replyFont: "serif" | "sans";
  width: "narrow" | "wide";
  motion: "system" | "reduce";
  contrast: "system" | "high";
  lang: string;
  model: "joy" | "fast";
  effort: Effort;
  fullName: string;
  nickname: string;
  orgId: string;
  dynamic: boolean;
  artifacts: boolean;
  charts: boolean;
  files: boolean;
  internet: boolean;
};
type State = { chats: Chat[]; projects: Project[]; settings: Settings };

const KEY = "mini_ui_v1";
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const uuid = () => (crypto as any)?.randomUUID?.() ?? `${uid()}-${uid()}`;

const defaults = (): State => ({
  chats: [],
  projects: [],
  settings: {
    theme: "system", uiFont: "default", replyFont: "serif", width: "narrow", motion: "system", contrast: "system",
    lang: "tr", model: "joy", effort: "Düşük", fullName: "", nickname: "", orgId: uuid(),
    dynamic: true, artifacts: true, charts: true, files: true, internet: false,
  },
});

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const d = defaults();
      return { chats: p.chats || [], projects: p.projects || [], settings: { ...d.settings, ...(p.settings || {}) } };
    }
  } catch {}
  return defaults();
}

let state: State = load();
const subs = new Set<() => void>();
function commit(next: State) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const useStore = () => useSyncExternalStore(subscribe, () => state);
export const getState = () => state;

export const newId = uid;

export function createChat(title = "Yeni sohbet"): Chat {
  const c: Chat = { id: uid(), title, msgs: [], updated: Date.now() };
  commit({ ...state, chats: [c, ...state.chats] });
  return c;
}
export function patchChat(id: string, fn: (c: Chat) => Chat) {
  commit({ ...state, chats: state.chats.map((c) => (c.id === id ? fn(c) : c)) });
}
export const addMsg = (id: string, m: ChatMsg) => patchChat(id, (c) => ({ ...c, msgs: [...c.msgs, m], updated: Date.now() }));
export const setLastText = (id: string, text: string) =>
  patchChat(id, (c) => ({ ...c, msgs: c.msgs.map((m, i) => (i === c.msgs.length - 1 ? { ...m, text } : m)) }));
export const popLast = (id: string) => patchChat(id, (c) => ({ ...c, msgs: c.msgs.slice(0, -1) }));
export const renameChat = (id: string, title: string) => patchChat(id, (c) => ({ ...c, title: title.trim() || c.title }));
export const togglePin = (id: string) => patchChat(id, (c) => ({ ...c, pinned: !c.pinned }));
export const setProject = (id: string, project: string | null) => patchChat(id, (c) => ({ ...c, project }));
export const deleteChat = (id: string) => commit({ ...state, chats: state.chats.filter((c) => c.id !== id) });
export function addProject(name: string): Project {
  const p = { id: uid(), name: name.trim() || "Yeni proje" };
  commit({ ...state, projects: [...state.projects, p] });
  return p;
}
export const deleteProject = (id: string) =>
  commit({ ...state, projects: state.projects.filter((p) => p.id !== id), chats: state.chats.map((c) => (c.project === id ? { ...c, project: null } : c)) });
export const setSetting = <K extends keyof Settings>(k: K, v: Settings[K]) => commit({ ...state, settings: { ...state.settings, [k]: v } });

export function ago(ts: number): string {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 45) return "şimdi";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} dakika önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} saat önce`;
  const d = Math.round(h / 24);
  return `${d} gün önce`;
}

export const EFFORT_API: Record<Effort, string> = { "Düşük": "Low", "Orta": "Medium", "Yüksek": "Medium", "Ekstra yüksek": "Max Effort", "Maksimum": "Max Effort" };
export const MODELS = [
  { id: "joy" as const, name: "Joy 5", desc: "En zorlu görevleriniz için" },
  { id: "fast" as const, name: "Mini Hızlı", desc: "Hızlı yanıtlar için en hızlı" },
];
