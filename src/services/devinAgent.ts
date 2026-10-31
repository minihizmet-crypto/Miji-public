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
  },
  opts: {
    onEvent: (events: AutoEvent[]) => void;
    onLog?: (kind: string, text: string) => void;
    signal?: AbortSignal;
  }
): Promise<DevinSessionMeta> {
  const events: AutoEvent[] = [];
  const meta: DevinSessionMeta = { done: false };
  let attempt = 0;

  while (true) {
    let sawContinue = false;
    let sandboxId = body.sandboxId;
    try { sandboxId = sandboxId || localStorage.getItem("mini_agent_sandbox_id") || undefined; } catch { /* yok */ }

    const res = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: "anon", Authorization: "Bearer anon" },
      body: JSON.stringify({ ...body, sandboxId, resume: attempt > 0 }),
      signal: opts.signal,
    });
    if (!res.body) throw new Error("Agent yanıtı boş (stream yok).");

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
          if (ev.type === "step" && opts.onLog) opts.onLog("ai", `\u25b6 ${anyEv.title}`);
          if (ev.type === "log" && opts.onLog) opts.onLog("info", `$ ${anyEv.text}`);
          if (ev.type === "error" && opts.onLog) opts.onLog("error", `\u26a0 ${anyEv.message}`);
          opts.onEvent([...events]);
        } catch { /* geçersiz olay atla */ }
      }
    }

    // Görev bitti ya da devam gerekmiyor → çık. Aksi halde OTOMATİK devam (resume).
    if (meta.done || !sawContinue || ++attempt > 12) break;
    if (opts.onLog) opts.onLog("info", "\u21bb Görev uzun — kaldığı yerden devam ediliyor…");
  }

  return meta;
}
