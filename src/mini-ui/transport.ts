import { executeMultiProviderChatStream, type AIMessage, type AIMessageContentPart } from "@/services/aiProviderService";

/** Sahibi olmayan IP'ler için /chatrequest gövdesi 10 KB ile sınırlı (api/chat.js). Alan payı bırakılır. */
export const CHAT_BODY_BYTES = 8_800;
export const MOBILE_TEXT_CHARS = 100_000;

export const bytesOf = (v: unknown) => new TextEncoder().encode(typeof v === "string" ? v : JSON.stringify(v)).length;

/** UTF-8 bayt sınırına göre kısaltır (Türkçe karakterler 2 bayt). */
export function clipBytes(s: string, max: number, note = "\n… (kısaltıldı)"): string {
  if (max <= 0) return "";
  if (bytesOf(s) <= max) return s;
  let lo = 0, hi = s.length;
  const n = bytesOf(note);
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (bytesOf(s.slice(0, mid)) + n <= max) lo = mid; else hi = mid - 1; }
  return s.slice(0, lo) + note;
}

export type Pack = { ctx: string; user: string; texts: string; extra: string };
/** Son kullanıcı mesajını bütçeye sığdırır. Öncelik: kullanıcı metni > bağlam > araç sonucu > ekli dosya. */
export function packLast(p: Pack, budget: number): string {
  let left = budget;
  const user = clipBytes(p.user, Math.min(left, 5_000)); left -= bytesOf(user);
  const ctx = left > 200 ? clipBytes(p.ctx, Math.min(left, 2_400), "") : ""; left -= bytesOf(ctx);
  const extra = clipBytes(p.extra, Math.max(0, Math.min(left, 3_000))); left -= bytesOf(extra);
  const texts = clipBytes(p.texts, Math.max(0, left));
  return ctx + user + texts + extra;
}

/** Geçmişi (en yeniler öncelikli, her mesaj kısaltılarak) bütçeye sığdırır. */
export function packHistory(hist: AIMessage[], budget: number): AIMessage[] {
  const out: AIMessage[] = [];
  let left = budget;
  for (let i = hist.length - 1; i >= 0 && left > 150; i--) {
    const m = hist[i];
    const text = typeof m.content === "string" ? m.content : "";
    const c = clipBytes(text, Math.min(left - 40, 1_400));
    out.unshift({ role: m.role, content: c });
    left -= bytesOf(c) + 40;
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

export const hasImage = (msgs: AIMessage[]) => msgs.some((m) => Array.isArray(m.content) && m.content.some((p: AIMessageContentPart) => p.type === "image_url"));

/** /api/mobile-chat SSE istemcisi: görselli ve büyük istekler için (4 MB, IP başına dakikada 20). */
export async function mobileChatStream(messages: AIMessage[], model: string, onDelta: (d: string) => void, signal?: AbortSignal): Promise<{ text: string }> {
  const res = await fetch("/api/mobile-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: model === "fast" ? "fast" : "joy", messages }), signal });
  if (!res.ok || !res.body) {
    let msg = `HTTP ${res.status}`;
    try { const j = await res.json(); if (j?.error) msg = String(j.error); } catch {}
    throw new Error(msg);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const parts = buf.split("\n\n");
    buf = parts.pop() || "";
    for (const part of parts) {
      for (const line of part.split("\n")) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const j = JSON.parse(payload);
          if (j?.error) throw new Error(typeof j.error === "string" ? j.error : j.error?.message || "Sunucu hatası");
          const d = j?.choices?.[0]?.delta?.content;
          if (typeof d === "string" && d) { text += d; onDelta(d); }
        } catch (e: any) { if (e instanceof Error && !/JSON/.test(e.name)) throw e; }
      }
    }
  }
  return { text };
}

const LIMIT_RE = /10 ?KB|256 ?KB|Body too large|Gövde çok büyük|413|too large/i;

/** Metin → /chatrequest (çok sağlayıcılı); görsel veya sınır aşımı → /api/mobile-chat. */
export async function streamChat(messages: AIMessage[], model: "joy" | "fast", onDelta: (d: string) => void, effort: string, opts: { signal?: AbortSignal } = {}): Promise<{ text: string; via: "chat" | "mobile" }> {
  if (!hasImage(messages) && bytesOf(messages) <= CHAT_BODY_BYTES) {
    try {
      const r = await executeMultiProviderChatStream(messages, model, onDelta, effort);
      return { text: r?.text ?? "", via: "chat" };
    } catch (e: any) {
      if (!LIMIT_RE.test(String(e?.message || e))) throw e;
    }
  }
  const r = await mobileChatStream(messages, model, onDelta, opts.signal);
  return { text: r.text, via: "mobile" };
}
