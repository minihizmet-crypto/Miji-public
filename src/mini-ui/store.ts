import { useSyncExternalStore } from "react";

export type Attachment = { name: string; kind: "image" | "text"; data: string; size: number };
export type Source = { title: string; url: string; source: string };
export type ToolRun = {
  name: string; detail?: string; sources?: Source[];
  /** Komut çalıştırma bloğu için alanlar */
  kind?: "term"; lang?: string; code?: string; out?: string; err?: string; exit?: number; running?: boolean; where?: "sandbox" | "tarayici";
};
export type Segment = { text?: string; run?: ToolRun };
export type Media = { kind: "image"; src: string; title?: string };
export type Pending = { id?: string; name: string; args: any };
export type AgentMeta = { url?: string; fileName?: string; fileBase64?: string; siteHtml?: string };
export type ChatMsg = { id: string; role: "user" | "assistant"; text: string; at: number; attachments?: Attachment[]; tools?: ToolRun[]; segs?: Segment[]; status?: string; fb?: "up" | "down";
  /** Ajan modu: SSE olayları, onay bekleyen komutlar ve çıktılar */
  events?: any[]; agentMeta?: AgentMeta; pending?: Pending[]; media?: Media[] };
export type Chat = { id: string; title: string; pinned?: boolean; project?: string | null; msgs: ChatMsg[]; updated: number };
export type Project = { id: string; name: string; instructions?: string };
export type Skill = { id: string; name: string; desc: string; prompt: string; on: boolean };
export type Effort = "Düşük" | "Orta" | "Yüksek" | "Ekstra yüksek" | "Maksimum";
export type Design = "none" | "minimal" | "dark" | "vivid";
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
  job: string;
  avatar: string;
  orgId: string;
  instructions: string;
  mode: "chat" | "agent";
  webSearch: boolean;
  runCommands: boolean;
  plugWeather: boolean;
  plugPages: boolean;
  uploads: boolean;
  showArtifacts: boolean;
  design: Design;
  notify: boolean;
  voiceName: string;
  voiceRate: number;
  sideClosed: boolean;
  planHidden: boolean;
};
type State = { chats: Chat[]; projects: Project[]; skills: Skill[]; settings: Settings };

const KEY = "mini_ui_v1";
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const uuid = () => (globalThis.crypto as any)?.randomUUID?.() ?? `${uid()}-${uid()}`;

export const DEFAULT_SKILLS: Skill[] = [
  { id: "s-ceviri", name: "Çevirmen", desc: "Metinleri doğal ve akıcı biçimde çevirir", prompt: "Çeviri yaparken anlamı koru, doğal ve akıcı yaz; gerekirse alternatif karşılıkları kısaca belirt.", on: false },
  { id: "s-ozet", name: "Özetleyici", desc: "Uzun metinleri kısa maddelere indirir", prompt: "Cevapları kısa tut; uzun içerikleri önce tek cümlelik özet, sonra en fazla 5 madde olarak ver.", on: false },
  { id: "s-kod", name: "Kod inceleyici", desc: "Kodda hata, güvenlik ve sadelik denetimi", prompt: "Kod verildiğinde önce hataları ve güvenlik sorunlarını, sonra sadeleştirme önerilerini sırala; düzeltilmiş kodu ver.", on: false },
];

const defaults = (): State => ({
  chats: [], projects: [], skills: DEFAULT_SKILLS.map((s) => ({ ...s })),
  settings: {
    theme: "system", uiFont: "default", replyFont: "serif", width: "narrow", motion: "system", contrast: "system",
    lang: "tr", model: "joy", effort: "Düşük", fullName: "", nickname: "", job: "", avatar: "", orgId: uuid(), instructions: "",
    mode: "chat", webSearch: true, runCommands: true, plugWeather: true, plugPages: true, uploads: true, showArtifacts: true, design: "none", notify: false,
    voiceName: "", voiceRate: 1, sideClosed: false, planHidden: false,
  },
});

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const d = defaults();
      return { chats: p.chats || [], projects: p.projects || [], skills: p.skills || d.skills, settings: { ...d.settings, ...(p.settings || {}) } };
    }
  } catch {}
  return defaults();
}

let state: State = load();
const subs = new Set<() => void>();
let lazy = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const persist = () => { timer = null; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
/** Akış sırasında (çok sık güncelleme) diske yazmayı geciktirir; akış bitince hemen yazar. */
export function setLazyPersist(on: boolean) { lazy = on; if (!on) { if (timer) clearTimeout(timer); persist(); } }
export const flushStore = () => { if (timer) clearTimeout(timer); persist(); };
if (typeof window !== "undefined") window.addEventListener("pagehide", flushStore);
function commit(next: State) {
  state = next;
  if (lazy) { if (!timer) timer = setTimeout(persist, 400); } else persist();
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const useStore = () => useSyncExternalStore(subscribe, () => state);
export const getState = () => state;
/** Testler için: depoyu sıfırlar. */
export const __reset = (s?: Partial<State>) => commit({ ...defaults(), ...(s || {}) });

export const newId = uid;

export function createChat(title = "Yeni sohbet", project: string | null = null): Chat {
  const c: Chat = { id: uid(), title, project, msgs: [], updated: Date.now() };
  commit({ ...state, chats: [c, ...state.chats] });
  return c;
}
export function importChat(title: string, msgs: { role: "user" | "assistant"; text: string }[]): Chat {
  const now = Date.now();
  const c: Chat = { id: uid(), title: title || "İçe aktarılan sohbet", msgs: msgs.map((m, i) => ({ id: uid(), role: m.role, text: m.text, at: now + i })), updated: now };
  commit({ ...state, chats: [c, ...state.chats] });
  return c;
}
export function patchChat(id: string, fn: (c: Chat) => Chat) {
  commit({ ...state, chats: state.chats.map((c) => (c.id === id ? fn(c) : c)) });
}
export const patchMsg = (chatId: string, msgId: string, fn: (m: ChatMsg) => ChatMsg) =>
  patchChat(chatId, (c) => ({ ...c, msgs: c.msgs.map((m) => (m.id === msgId ? fn(m) : m)) }));
export const addMsg = (id: string, m: ChatMsg) => patchChat(id, (c) => ({ ...c, msgs: [...c.msgs, m], updated: Date.now() }));
export const setLastText = (id: string, text: string) =>
  patchChat(id, (c) => ({ ...c, msgs: c.msgs.map((m, i) => (i === c.msgs.length - 1 ? { ...m, text, status: undefined } : m)) }));
export const patchLast = (id: string, fn: (m: ChatMsg) => ChatMsg) =>
  patchChat(id, (c) => ({ ...c, msgs: c.msgs.map((m, i) => (i === c.msgs.length - 1 ? fn(m) : m)) }));
export const popLast = (id: string) => patchChat(id, (c) => ({ ...c, msgs: c.msgs.slice(0, -1) }));
export const truncateFrom = (id: string, msgId: string) =>
  patchChat(id, (c) => { const i = c.msgs.findIndex((m) => m.id === msgId); return i < 0 ? c : { ...c, msgs: c.msgs.slice(0, i) }; });
export const renameChat = (id: string, title: string) => patchChat(id, (c) => ({ ...c, title: title.trim() || c.title }));
export const togglePin = (id: string) => patchChat(id, (c) => ({ ...c, pinned: !c.pinned }));
export const setProject = (id: string, project: string | null) => patchChat(id, (c) => ({ ...c, project }));
export const deleteChat = (id: string) => commit({ ...state, chats: state.chats.filter((c) => c.id !== id) });
export const deleteChats = (ids: string[]) => commit({ ...state, chats: state.chats.filter((c) => !ids.includes(c.id)) });
export const clearAllChats = () => commit({ ...state, chats: [] });

export function addProject(name: string): Project {
  const p: Project = { id: uid(), name: name.trim() || "Yeni proje" };
  commit({ ...state, projects: [...state.projects, p] });
  return p;
}
export const patchProject = (id: string, fn: (p: Project) => Project) => commit({ ...state, projects: state.projects.map((p) => (p.id === id ? fn(p) : p)) });
export const deleteProject = (id: string) =>
  commit({ ...state, projects: state.projects.filter((p) => p.id !== id), chats: state.chats.map((c) => (c.project === id ? { ...c, project: null } : c)) });

export function addSkill(name: string, desc: string, prompt: string): Skill {
  const s: Skill = { id: uid(), name: name.trim() || "Yeni yetenek", desc: desc.trim(), prompt: prompt.trim(), on: true };
  commit({ ...state, skills: [...state.skills, s] });
  return s;
}
export const patchSkill = (id: string, fn: (s: Skill) => Skill) => commit({ ...state, skills: state.skills.map((s) => (s.id === id ? fn(s) : s)) });
export const deleteSkill = (id: string) => commit({ ...state, skills: state.skills.filter((s) => s.id !== id) });

export const setSetting = <K extends keyof Settings>(k: K, v: Settings[K]) => commit({ ...state, settings: { ...state.settings, [k]: v } });

export function exportAll(): string {
  return JSON.stringify({ exportedAt: new Date().toISOString(), chats: state.chats, projects: state.projects, skills: state.skills }, null, 2);
}

export type Artifact = { id: string; chatId: string; chatTitle: string; title: string; lang: string; code: string; at: number };
const EXT: Record<string, string> = { html: "html", js: "js", javascript: "js", ts: "ts", typescript: "ts", tsx: "tsx", jsx: "jsx", css: "css", json: "json", py: "py", python: "py", sh: "sh", bash: "sh", svg: "svg", md: "md", markdown: "md", sql: "sql", java: "java", c: "c", cpp: "cpp", go: "go", rs: "rs", php: "php", xml: "xml", yaml: "yml", yml: "yml", csv: "csv", txt: "txt" };
export const extFor = (lang: string) => EXT[lang.toLowerCase()] || "txt";
/** Yanıtlardaki kod bloklarını "yapıt" olarak çıkarır (≥4 satır veya html/svg). */
export function extractArtifacts(c: Chat, msg?: ChatMsg): Artifact[] {
  const out: Artifact[] = [];
  for (const m of msg ? [msg] : c.msgs) {
    if (m.role !== "assistant") continue;
    const re = /```([\w+-]*)\n([\s\S]*?)```/g;
    let r: RegExpExecArray | null, i = 0;
    while ((r = re.exec(m.text))) {
      const lang = (r[1] || "txt").toLowerCase(), code = r[2].replace(/\n$/, "");
      if (code.split("\n").length < 4 && !["html", "svg"].includes(lang)) { i++; continue; }
      out.push({ id: `${m.id}-${i}`, chatId: c.id, chatTitle: c.title, title: `${lang === "html" ? "sayfa" : lang === "svg" ? "çizim" : "kod"}-${i + 1}.${extFor(lang)}`, lang, code, at: m.at });
      i++;
    }
  }
  return out;
}

export function ago(ts: number): string {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 45) return "şimdi";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} dakika önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} saat önce`;
  return `${Math.round(h / 24)} gün önce`;
}

export const EFFORT_API: Record<Effort, string> = { "Düşük": "Low", "Orta": "Medium", "Yüksek": "Medium", "Ekstra yüksek": "Max Effort", "Maksimum": "Max Effort" };
export const MODELS = [
  { id: "joy" as const, name: "Joy 5", desc: "En zorlu görevleriniz için" },
  { id: "fast" as const, name: "Mini Hızlı", desc: "Hızlı yanıtlar için en hızlı" },
];
export const DESIGNS: { id: Design; name: string; hint: string }[] = [
  { id: "none", name: "Yok", hint: "" },
  { id: "minimal", name: "Minimal", hint: "Web arayüzü/tasarım üretirken sade, bol boşluklu, tek vurgu renkli, sistem yazı tipli minimal bir tasarım dili kullan." },
  { id: "dark", name: "Koyu", hint: "Web arayüzü/tasarım üretirken koyu zemin, yüksek kontrast ve mavi vurgu rengi kullan." },
  { id: "vivid", name: "Canlı", hint: "Web arayüzü/tasarım üretirken canlı renkler, yuvarlak köşeler ve cesur başlıklar kullan." },
];
