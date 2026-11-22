import { useSyncExternalStore } from "react";
import { executeMultiProviderChatStream, type AIMessage, type AIMessageContentPart } from "@/services/aiProviderService";
import { fetchDeepPageContent, formatSearchResultsForAI, performDuckDuckGoSearch, performGeminiWebSearch, shouldAutoWebSearch, type WebSearchResult } from "@/services/webSearchService";
import { fetchLiveWeather } from "@/services/weatherService";
import { addMsg, setLastText, popLast, patchChat, patchLast, getState, newId, truncateFrom, EFFORT_API, DESIGNS, type Attachment, type Chat, type ToolRun } from "./store";

let busyId: string | null = null;
let stopped = false;
const subs = new Set<() => void>();
const setBusy = (id: string | null) => { busyId = id; subs.forEach((f) => f()); };
export const useBusy = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => busyId);
export const stopStreaming = () => { stopped = true; setBusy(null); };
export const isBusy = () => busyId !== null;

/** Sunucu "system" rolünü süzdüğü için kalıcı talimatlar son kullanıcı mesajının önüne gömülür. */
export function buildContext(chat: Chat): string {
  const { settings, skills, projects } = getState();
  const parts: string[] = [];
  if (settings.instructions.trim()) parts.push(`Kullanıcının kalıcı talimatları:\n${settings.instructions.trim()}`);
  if (settings.job.trim()) parts.push(`Kullanıcının mesleği/alanı: ${settings.job.trim()}`);
  const who = (settings.nickname || settings.fullName).trim();
  if (who) parts.push(`Kullanıcıya "${who}" diye hitap et.`);
  const proj = projects.find((p) => p.id === chat.project);
  if (proj?.instructions?.trim()) parts.push(`"${proj.name}" projesinin talimatları:\n${proj.instructions.trim()}`);
  for (const s of skills.filter((x) => x.on && x.prompt)) parts.push(`Etkin yetenek – ${s.name}: ${s.prompt}`);
  const d = DESIGNS.find((x) => x.id === settings.design);
  if (d?.hint) parts.push(d.hint);
  return parts.length ? `[Bağlam – kullanıcıya gösterme, sadece uy]\n${parts.join("\n\n")}\n[/Bağlam]\n\n` : "";
}

const URL_RE = /https?:\/\/[^\s)>"']+/g;
const WEATHER_RE = /hava\s*durumu|hava\s*nasıl|kaç\s*derece|yağmur\s*yağacak\s*mı/i;

async function gatherTools(text: string, push: (t: ToolRun) => void, status: (s: string) => void): Promise<string> {
  const { settings } = getState();
  let extra = "";
  if (settings.plugWeather && WEATHER_RE.test(text)) {
    status("Hava durumu alınıyor…");
    const w = await fetchLiveWeather(text).catch(() => null);
    if (w) { extra += `\n\n[Canlı hava durumu verisi]\n${w.formattedSummary}`; push({ name: "Hava durumu", detail: `${w.city}, ${w.country}` }); }
  }
  if (settings.plugPages) {
    const urls = Array.from(new Set(text.match(URL_RE) || [])).slice(0, 2);
    for (const u of urls) {
      status("Sayfa okunuyor…");
      const page = await fetchDeepPageContent(u).catch(() => null);
      if (page) { extra += `\n\n[Sayfa içeriği: ${u}]\n${page}`; push({ name: "Sayfa okundu", detail: u, sources: [{ title: u, url: u, source: new URL(u).hostname }] }); }
    }
  }
  if (settings.webSearch && shouldAutoWebSearch(text)) {
    status("Web'de aranıyor…");
    let results: WebSearchResult[] = [];
    try { results = await performGeminiWebSearch(text); } catch {}
    if (!results.length) { try { results = await performDuckDuckGoSearch(text); } catch {} }
    results = results.slice(0, 5);
    if (results.length) {
      extra += `\n\n${formatSearchResultsForAI(text, results)}`;
      push({ name: "Web'de arandı", detail: text.length > 60 ? text.slice(0, 60) + "…" : text, sources: results.map((r) => ({ title: r.title, url: r.url, source: r.source })) });
    }
  }
  return extra;
}

export async function send(chatId: string, text: string, attachments: Attachment[] = []): Promise<string> {
  const clean = text.trim();
  if ((!clean && !attachments.length) || busyId) return "";
  const { settings } = getState();
  const chat = getState().chats.find((c) => c.id === chatId);
  if (!chat) return "";

  const history: AIMessage[] = chat.msgs.filter((m) => m.text).map((m) => ({ role: m.role, content: m.text }));
  addMsg(chatId, { id: newId(), role: "user", text: clean, at: Date.now(), attachments: attachments.length ? attachments : undefined });
  if (chat.msgs.length === 0 && (!chat.title || chat.title === "Yeni sohbet")) patchChat(chatId, (c) => ({ ...c, title: (clean || attachments[0]?.name || "Yeni sohbet").replace(/\s+/g, " ").slice(0, 42) }));
  addMsg(chatId, { id: newId(), role: "assistant", text: "", at: Date.now(), status: "Düşünüyor…" });

  stopped = false;
  setBusy(chatId);
  let acc = "";
  let final = "";
  try {
    const tools: ToolRun[] = [];
    const extra = await gatherTools(clean, (t) => { tools.push(t); patchLast(chatId, (m) => ({ ...m, tools: [...tools] })); }, (s) => patchLast(chatId, (m) => ({ ...m, status: s })));
    if (stopped) return "";
    patchLast(chatId, (m) => ({ ...m, status: "Düşünüyor…" }));

    const texts = attachments.filter((a) => a.kind === "text").map((a) => `\n\n[Ekli dosya: ${a.name}]\n\`\`\`\n${a.data}\n\`\`\``).join("");
    const full = buildContext(chat) + clean + texts + extra;
    const imgs = attachments.filter((a) => a.kind === "image");
    const content: string | AIMessageContentPart[] = imgs.length
      ? [{ type: "text", text: full || "Bu görseli incele." }, ...imgs.map((a) => ({ type: "image_url" as const, image_url: { url: a.data } }))]
      : full;
    const res = await executeMultiProviderChatStream([...history, { role: "user", content }], settings.model, (d) => {
      if (stopped) return;
      acc += d;
      setLastText(chatId, acc);
    }, EFFORT_API[settings.effort]);
    if (!stopped) { final = (res?.text && res.text.length >= acc.length ? res.text : acc) || "…"; setLastText(chatId, final); }
  } catch (e: any) {
    if (!stopped) {
      if (acc) { final = acc; setLastText(chatId, acc); }
      else {
        const keep = (() => { const l = getState().chats.find((c) => c.id === chatId)?.msgs; return l?.[l.length - 1]?.tools; })();
        popLast(chatId);
        final = "Bir hata oluştu, lütfen tekrar dene. (" + String(e?.message || e).slice(0, 120) + ")";
        addMsg(chatId, { id: newId(), role: "assistant", text: final, at: Date.now(), tools: keep });
      }
    }
  } finally {
    if (busyId === chatId) setBusy(null);
  }
  try {
    if (final && settings.notify && typeof document !== "undefined" && document.hidden && (globalThis as any).Notification?.permission === "granted")
      new Notification("Mini AI", { body: final.replace(/\s+/g, " ").slice(0, 100), icon: "/mini-logo.png" });
  } catch {}
  return final;
}

/** Son yanıtı silip aynı soruyu yeniden gönderir. */
export function retry(chatId: string) {
  const c = getState().chats.find((x) => x.id === chatId);
  if (!c || busyId) return;
  const lastUser = [...c.msgs].reverse().find((m) => m.role === "user");
  if (!lastUser) return;
  truncateFrom(chatId, lastUser.id);
  return send(chatId, lastUser.text, lastUser.attachments);
}

/** Kullanıcı mesajını düzenleyip o noktadan yeniden gönderir. */
export function editAndResend(chatId: string, msgId: string, text: string) {
  const c = getState().chats.find((x) => x.id === chatId);
  const m = c?.msgs.find((x) => x.id === msgId);
  if (!c || !m || busyId) return;
  truncateFrom(chatId, msgId);
  return send(chatId, text, m.attachments);
}
