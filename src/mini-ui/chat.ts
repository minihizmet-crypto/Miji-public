import { type AIMessage, type AIMessageContentPart } from "@/services/aiProviderService";
import { fetchDeepPageContent, formatSearchResultsForAI, performDuckDuckGoSearch, shouldAutoWebSearch, type WebSearchResult } from "@/services/webSearchService";
import { fetchLiveWeather } from "@/services/weatherService";
import { addMsg, patchChat, patchLast, getState, newId, truncateFrom, EFFORT_API, DESIGNS, type Attachment, type Chat, type Segment, type ToolRun } from "./store";
import { clipOut, extractBlocks, parseCommand, runCommand, stripBlocks, toolResultText, type RunResult } from "./runner";
import { begin, end, signal, wasStopped, useBusy, isBusy, stopStreaming } from "./busy";
import { bytesOf, CHAT_BODY_BYTES, clipBytes, packHistory, packLast, streamChat } from "./transport";
import { sendAgent } from "./agent";
import { toast } from "sonner";
import { estimateMessageCredits, getDailyCredits, refundDailyCredits, reserveDailyCredits, settleDailyCredits } from "./credits";

export { useBusy, isBusy, stopStreaming };

/** Kısa komut yönergesi (sunucu gövde sınırı yüzünden ~350 bayt). */
export const TERM_HINT = "Kod/komut çalıştırabilirsin: gerektiğinde yalnızca `[[TERM: python: kod]]` (bash:, node:, java: da olur) yaz ve dur; çıktıyı ben veririm. İnternet yok, dosyalar kalıcı değil, 15 sn sınır. Hesapları tahmin etme, çalıştırıp doğrula.";

/** Sunucu "system" rolünü süzdüğü için kalıcı talimatlar son kullanıcı mesajının önüne gömülür. */
export function buildContext(chat: Chat): string {
  const { settings, skills, projects } = getState();
  const parts: string[] = [];
  if (settings.instructions.trim()) parts.push(`Kullanıcının kalıcı talimatları:\n${clipBytes(settings.instructions.trim(), 1200, "…")}`);
  if (settings.job.trim()) parts.push(`Kullanıcının mesleği/alanı: ${settings.job.trim()}`);
  const who = (settings.nickname || settings.fullName).trim();
  if (who) parts.push(`Kullanıcıya "${who}" diye hitap et.`);
  const proj = projects.find((p) => p.id === chat.project);
  if (proj?.instructions?.trim()) parts.push(`"${proj.name}" projesinin talimatları:\n${clipBytes(proj.instructions.trim(), 800, "…")}`);
  for (const s of skills.filter((x) => x.on && x.prompt)) parts.push(`Etkin yetenek – ${s.name}: ${clipBytes(s.prompt, 400, "…")}`);
  const d = DESIGNS.find((x) => x.id === settings.design);
  if (d?.hint) parts.push(d.hint);
  if (settings.runCommands) parts.push(TERM_HINT);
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
    try { results = await performDuckDuckGoSearch(text); } catch {}
    results = results.slice(0, 5);
    if (results.length) {
      extra += `\n\n${formatSearchResultsForAI(text, results)}`;
      push({ name: "Web'de arandı", detail: text.length > 60 ? text.slice(0, 60) + "…" : text, sources: results.map((r) => ({ title: r.title, url: r.url, source: r.source })) });
    }
  }
  return extra;
}

const MAX_RUNS = 4;
/** /api/mobile-chat (görselli) yolu için karakter bütçesi (sunucu 120.000 karakterde reddeder). */
export const BODY_BUDGET = 100_000;
const sizeOf = (m: AIMessage) => JSON.stringify(m).length;

/** Karakter bütçesine sığdırır (mobil/görselli yol): en eski mesajları atar, gerekirse son metni kısaltır. */
export function fitBudget(msgs: AIMessage[], budget = BODY_BUDGET): AIMessage[] {
  const out = [...msgs];
  const total = () => out.reduce((a, m) => a + sizeOf(m), 0);
  while (total() > budget && out.length > 1) out.shift();
  if (total() > budget) {
    const last = out[out.length - 1];
    const over = total() - budget + 200;
    if (typeof last.content === "string") out[out.length - 1] = { ...last, content: last.content.slice(0, Math.max(500, last.content.length - over)) + "\n… (kısaltıldı)" };
    else out[out.length - 1] = { ...last, content: last.content.map((p) => (p.type === "text" ? { ...p, text: p.text.slice(0, Math.max(500, p.text.length - over)) + "\n… (kısaltıldı)" } : p)) as AIMessageContentPart[] };
  }
  return out;
}

export function friendlyError(e: any): string {
  const m = String(e?.message || e || "");
  if (/Body too large|Gövde çok büyük|413|payload too large|Request too large/i.test(m)) return "Mesaj sunucunun boyut sınırını aştı. Daha kısa bir mesaj veya daha küçük bir görsel dene.";
  if (/rate limit|429|too many/i.test(m)) return "Çok hızlı istek gönderildi. Biraz bekleyip tekrar dene.";
  if (/failed to fetch|networkerror|load failed/i.test(m)) return "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.";
  return "Bir hata oluştu, lütfen tekrar dene. (" + m.replace(/^\{?"?error"?:?\s*/i, "").slice(0, 140) + ")";
}

const clipText = (s: string, n = 60_000) => (s.length > n ? s.slice(0, n) + "\n… (dosya kısaltıldı)" : s);

async function sendUncharged(chatId: string, text: string, attachments: Attachment[], outcome: { completed: boolean }): Promise<string> {
  const clean = text.trim();
  if (!clean && !attachments.length) return "";
  if (getState().settings.mode === "agent") {
    const result = await sendAgent(chatId, text, attachments);
    outcome.completed = Boolean(result) && !result.startsWith("Ajan hatası:");
    return result;
  }
  const { settings } = getState();
  const chat = getState().chats.find((c) => c.id === chatId);
  if (!chat || !begin(chatId)) return "";

  const history: AIMessage[] = chat.msgs.filter((m) => m.text).map((m) => ({ role: m.role, content: m.text }));
  addMsg(chatId, { id: newId(), role: "user", text: clean, at: Date.now(), attachments: attachments.length ? attachments : undefined });
  if (chat.msgs.length === 0 && (!chat.title || chat.title === "Yeni sohbet")) patchChat(chatId, (c) => ({ ...c, title: (clean || attachments[0]?.name || "Yeni sohbet").replace(/\s+/g, " ").slice(0, 42) }));
  addMsg(chatId, { id: newId(), role: "assistant", text: "", at: Date.now(), status: "Düşünüyor…" });

  const segs: Segment[] = [];
  const sync = (live?: string, status?: string) => {
    const all: Segment[] = [...segs.map((x) => (x.run ? { run: { ...x.run } } : { ...x })), ...(live ? [{ text: live }] : [])];
    const plain = all.filter((x) => x.text).map((x) => x.text).join("\n\n");
    patchLast(chatId, (m) => ({ ...m, text: plain, segs: all.some((x) => x.run) ? all : undefined, status }));
  };
  let final = "";
  try {
    const tools: ToolRun[] = [];
    const extra = await gatherTools(clean, (t) => { tools.push(t); patchLast(chatId, (m) => ({ ...m, tools: [...tools] })); }, (s) => patchLast(chatId, (m) => ({ ...m, status: s })));
    if (wasStopped()) return "";
    const untrusted = tools.some((t) => t.sources?.length);

    const texts = attachments.filter((a) => a.kind === "text").map((a) => `\n\n[Ekli dosya: ${a.name}]\n\`\`\`\n${clipText(a.data)}\n\`\`\``).join("");
    const imgs = attachments.filter((a) => a.kind === "image").slice(0, 2);
    const ctx = buildContext(chat);
    const turns: { a: string; r: string }[] = [];

    /** Her tur için isteği kurar: görselliyse karakter bütçesi (mobil yol), değilse 8,8 KB bayt bütçesi. */
    const build = (): AIMessage[] => {
      if (imgs.length) {
        const full = ctx + clean + texts + extra;
        const content: AIMessageContentPart[] = [{ type: "text", text: full || "Bu görseli incele." }, ...imgs.map((a) => ({ type: "image_url" as const, image_url: { url: a.data } }))];
        return fitBudget([...history, { role: "user", content }, ...turns.flatMap((x) => [{ role: "assistant" as const, content: x.a }, { role: "user" as const, content: x.r }])]);
      }
      const t: AIMessage[] = turns.slice(-2).flatMap((x) => [{ role: "assistant" as const, content: clipBytes(x.a, 1200) }, { role: "user" as const, content: clipBytes(x.r, 1800) }]);
      const tb = bytesOf(t);
      const last = packLast({ ctx, user: clean, texts, extra }, Math.max(1500, Math.min(5200, CHAT_BODY_BYTES - tb - 700)));
      const hist = packHistory(history, Math.max(0, CHAT_BODY_BYTES - tb - bytesOf(last) - 150));
      return [...hist, { role: "user", content: last }, ...t];
    };

    let runs = 0;
    for (;;) {
      let acc = "";
      patchLast(chatId, (m) => ({ ...m, status: "Düşünüyor…" }));
      const res = await streamChat(build(), settings.model, (d) => {
        if (wasStopped()) return;
        acc += d;
        sync(stripBlocks(acc));
      }, EFFORT_API[settings.effort], { signal: signal() });
      if (wasStopped()) return "";
      const raw = (res?.text && res.text.length >= acc.length ? res.text : acc) || "";
      const canRun = getState().settings.runCommands && runs < MAX_RUNS;
      const blocks = canRun ? extractBlocks(raw) : [];
      const prose = stripBlocks(raw);
      if (prose) segs.push({ text: prose });
      if (!blocks.length) { final = prose; if (!segs.length) { segs.push({ text: "…" }); final = "…"; } sync(); outcome.completed = true; break; }

      const results: RunResult[] = [];
      for (const b of blocks) {
        if (wasStopped()) return "";
        const { lang, code } = parseCommand(b);
        segs.push({ run: { name: "Bir komut çalıştırdı", kind: "term", lang, code, running: true } });
        sync(undefined, "Komut çalışıyor…");
        const r = await runCommand(b, { allowLocal: !untrusted });
        const run = segs[segs.length - 1].run!;
        Object.assign(run, { running: false, out: clipOut(r.stdout), err: clipOut([r.stderr, r.error ? `HATA: ${r.error}` : ""].filter(Boolean).join("\n")), exit: r.exit, where: r.where });
        results.push(r);
        sync();
      }
      runs++;
      turns.push({ a: raw, r: toolResultText(results) });
    }
  } catch (e: any) {
    if (!wasStopped()) {
      const msg = friendlyError(e);
      segs.push({ text: msg });
      final = msg;
      sync();
    }
  } finally {
    end(chatId);
  }
  try {
    if (final && settings.notify && typeof document !== "undefined" && document.hidden && (globalThis as any).Notification?.permission === "granted")
      new Notification("Mini AI", { body: final.replace(/\s+/g, " ").slice(0, 100), icon: "/mini-logo.png" });
  } catch {}
  return final;
}

/** Reserve credits before any provider call; refund aborted/failed requests. */
export async function send(chatId: string, text: string, attachments: Attachment[] = []): Promise<string> {
  const clean = text.trim();
  if (!clean && !attachments.length) return "";

  const { settings } = getState();
  const amount = estimateMessageCredits(clean, attachments, { mode: settings.mode, effort: settings.effort });
  const reservation = reserveDailyCredits(amount);
  if (!reservation) {
    const balance = getDailyCredits().balance;
    toast.error("Bugünkü kredi bakiyen yetersiz", {
      description: `Bu istek ${amount} kredi. Kalan ${balance}; günlük ${getDailyCredits().limit} kredin her gün yenilenir.`,
    });
    return "";
  }

  const outcome = { completed: false };
  try {
    const result = await sendUncharged(chatId, text, attachments, outcome);
    if (outcome.completed && result.trim()) settleDailyCredits(reservation);
    else refundDailyCredits(reservation);
    return result;
  } catch (error) {
    refundDailyCredits(reservation);
    throw error;
  }
}

/** Son yanıtı silip aynı soruyu yeniden gönderir. */
function hasCreditsForResend(text: string, attachments: Attachment[] = []): boolean {
  const { settings } = getState();
  const amount = estimateMessageCredits(text.trim(), attachments, { mode: settings.mode, effort: settings.effort });
  const balance = getDailyCredits().balance;
  if (balance >= amount) return true;
  toast.error("Bugünkü kredi bakiyen yetersiz", {
    description: `Bu istek ${amount} kredi. Kalan ${balance}; kredilerin her gün yenilenir.`,
  });
  return false;
}

export function retry(chatId: string) {
  const c = getState().chats.find((x) => x.id === chatId);
  if (!c || isBusy()) return;
  const lastUser = [...c.msgs].reverse().find((m) => m.role === "user");
  if (!lastUser) return;
  if (!hasCreditsForResend(lastUser.text, lastUser.attachments)) return;
  truncateFrom(chatId, lastUser.id);
  return send(chatId, lastUser.text, lastUser.attachments);
}

/** Kullanıcı mesajını düzenleyip o noktadan yeniden gönderir. */
export function editAndResend(chatId: string, msgId: string, text: string) {
  const c = getState().chats.find((x) => x.id === chatId);
  const m = c?.msgs.find((x) => x.id === msgId);
  if (!c || !m || isBusy()) return;
  if (!hasCreditsForResend(text, m.attachments)) return;
  truncateFrom(chatId, msgId);
  return send(chatId, text, m.attachments);
}
