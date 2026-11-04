// ============================================================================
// src/services/devinAgent.ts — Devin-stili agent oturum köprüsü
// `/api/agent` (gerçek E2B motoru) SSE akışını dinler. Uzun görevlerde sunucu
// `continue` olayı gönderir → istemci OTOMATİK olarak yeniden çağırır (resume),
// böylece 60sn serverless limiti aşılmadan görev baştan sona tamamlanır.
// ============================================================================

import { AutoEvent } from "../types";

export type DevinSessionMeta = {
  done: boolean;
  url?: string;
  fileName?: string;
  fileBase64?: string;
  siteHtml?: string;
};

export async function streamAgentSession(
  body: {
    operation: "run" | "file-edit";
    prompt?: string;
    fileName?: string;
    fileBase64?: string;
    instruction?: string;
    approved?: { id?: string; name: string; args: any }[];
    history?: { role: "user" | "assistant"; content: string }[];
    sandboxId?: string;
    images?: string[];
    intent?: { tools: boolean; desktop: boolean };
    connectors?: unknown;
  },
  opts: {
    onEvent: (events: AutoEvent[]) => void;
    onLog?: (kind: string, text: string) => void;
    signal?: AbortSignal;
  }
): Promise<DevinSessionMeta> {
  const events: AutoEvent[] = [];
  const meta: DevinSessionMeta = { done: false };
  const push = (ev: any) => { events.push(ev as AutoEvent); opts.onEvent([...events]); };
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  let hop = 0;       // devam (resume) sayısı: sunucu `continue` dediğinde ya da akış kesildiğinde artar
  let netFails = 0;  // ardışık ağ/HTTP hatası

  while (true) {
    let sawContinue = false;
    let sawError = false;
    let sandboxId = body.sandboxId;
    try { sandboxId = sandboxId || localStorage.getItem("mini_agent_sandbox_id") || undefined; } catch { /* yok */ }

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: "anon", Authorization: "Bearer anon" },
        body: JSON.stringify({ ...body, sandboxId, resume: hop > 0 }),
        signal: opts.signal,
      });
      if (!res.ok || !res.body) throw new Error(`Agent HTTP ${res.status}`);

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const chunks = buf.split("\n\n");
        buf = chunks.pop() || "";
        for (const c of chunks) {
          const line = c.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          try {
            const ev = JSON.parse(line.slice(6)) as AutoEvent;
            const anyEv = ev as any;
            // Devam isteklerinde sunucu görevi yeniden duyurur; aynı "Görev" satırı tekrar çıkmasın
            if (hop > 0 && ev.type === "task_start") continue;
            events.push(ev);
            if (ev.type === "sandbox" && anyEv.data?.id) {
              try { localStorage.setItem("mini_agent_sandbox_id", String(anyEv.data.id)); } catch { /* kota */ }
            }
            if (ev.type === "url" && anyEv.data?.url) meta.url = String(anyEv.data.url);
            if (ev.type === "done") {
              meta.done = true;
              if (anyEv.url) meta.url = anyEv.url;
              if (anyEv.fileName) meta.fileName = anyEv.fileName;
              if (anyEv.fileBase64) meta.fileBase64 = anyEv.fileBase64;
              if (anyEv.siteHtml) meta.siteHtml = anyEv.siteHtml;
            }
            if (ev.type === "continue") sawContinue = true;
            if (ev.type === "error") sawError = true;
            if (ev.type === "step" && opts.onLog) opts.onLog("ai", `\u25b6 ${anyEv.title}`);
            if (ev.type === "log" && opts.onLog) opts.onLog("info", `$ ${anyEv.text}`);
            if (ev.type === "error" && opts.onLog) opts.onLog("error", `\u26a0 ${anyEv.message}`);
            opts.onEvent([...events]);
          } catch { /* geçersiz olay atla */ }
        }
      }
      netFails = 0;
    } catch (e: any) {
      // Kullanıcı durdurduysa dışarı fırlat; ağ kopması/uyku modu ise kaldığı yerden devam et.
      if (opts.signal?.aborted || e?.name === "AbortError") {
        push({ type: "step", data: { title: "Durduruldu" } });
        push({ type: "done", stopped: true });
        meta.done = true;
        (meta as any).stopped = true;
        return meta;
      }
      if (++netFails > 6) throw e;
      push({ type: "step", data: { title: `Bağlantı koptu, devam ediliyor (${netFails}/6)…` } });
      opts.onLog?.("info", "\u21bb Bağlantı koptu — kaldığı yerden devam ediliyor…");
      await wait(1200 * netFails);
      hop++;
      continue;
    }

    // Bitti ya da hata geldi → çık. Aksi halde (sunucu `continue` dedi YA DA akış sessizce kesildi) → devam et.
    if (meta.done || sawError) break;
    if (++hop > 40) {
      push({ type: "error", message: "Bağlantı tekrar tekrar koptu; görev yarım kaldı. \"devam\" yazarak sürdürebilirsin." });
      break;
    }
    if (!sawContinue) {
      push({ type: "step", data: { title: "Bağlantı kesildi, kaldığı yerden devam ediliyor…" } });
      await wait(800);
    } else {
      opts.onLog?.("info", "\u21bb Görev uzun — kaldığı yerden devam ediliyor…");
    }
  }

  return meta;
}
