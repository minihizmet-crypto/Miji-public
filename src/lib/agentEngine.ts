// ============================================================================
// src/lib/agentEngine.ts — TAM DEĞİŞİM
// Eski dosyadaki sahte self-healing (string içinde "undefined"+".length" arayıp
// "✅ düzeltildi" yazan kısım) tamamen kaldırıldı.
// Bu motor kendi başına hiçbir şey uydurmaz: sadece agent-run edge function'ının
// SSE akışını dinler ve GERÇEK olayları UI'a aktarır.
// ============================================================================

import { Msg, AutoEvent, ProjectFile } from "../types";

export type AgentStepCallback = (event: AutoEvent) => void;

export type AgentRunOptions = {
  prompt: string;
  onEvent: AgentStepCallback;
  fnBaseUrl: string;
  anonKey: string;
  signal?: AbortSignal;
};

export type AgentRunResult = {
  finalMsg: Partial<Msg>;
  success: boolean;
  url: string | null;
  turns: number;
  files: ProjectFile[];
  transcript: string; // gerçek terminal çıktısı (log dosyası gibi)
};

export async function runAutonomousAgent({
  prompt,
  onEvent,
  fnBaseUrl,
  anonKey,
  signal,
}: AgentRunOptions): Promise<AgentRunResult> {
  const files = new Map<string, ProjectFile>();
  const logLines: string[] = [];
  let url: string | null = null;
  let turns = 0;
  let success = false;
  let reflection = "";
  let lastError = "";
  let healAttempts = 0;

  const log = (line: string) => {
    logLines.push(line);
    if (logLines.length > 4000) logLines.shift();
  };

  const res = await fetch(`${fnBaseUrl}/agent-run`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${anonKey}`,
      apikey: anonKey,
    },
    body: JSON.stringify({ prompt }),
    signal,
  });

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    onEvent({ type: "error", message: `agent-run ${res.status}: ${text.slice(0, 300)}` } as AutoEvent);
    return {
      finalMsg: { role: "assistant", content: `Ajan başlatılamadı (HTTP ${res.status}).` },
      success: false,
      url: null,
      turns: 0,
      files: [],
      transcript: text,
    };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      const line = chunk.split("\n").find((l) => l.startsWith("data:"));
      if (!line) continue;
      let e: any;
      try {
        e = JSON.parse(line.slice(5).trim());
      } catch {
        continue;
      }

      switch (e.type) {
        case "turn":
          turns = e.turn;
          log(`\n===== TUR ${e.turn}/${e.max} =====`);
          break;
        case "cmd":
          log(`$ ${e.cmd}`);
          break;
        case "cmd_result":
          log(`[exit ${e.exitCode}] ${e.ok ? "OK" : "FAIL"}${e.tail ? `\n${e.tail}` : ""}`);
          if (!e.ok) lastError = e.tail || `exit ${e.exitCode}`;
          break;
        case "log":
          log(e.text ?? "");
          break;
        case "file":
          files.set(e.path, { path: e.path, content: "" } as ProjectFile);
          break;
        case "probe":
          log(`HTTP ${e.status} ${e.ok ? "OK" : "FAIL"}${e.netErr ? ` (${e.netErr})` : ""}`);
          if (!e.ok) lastError = `HTTP ${e.status}${e.netErr ? ` — ${e.netErr}` : ""}`;
          break;
        case "heal_attempt":
          healAttempts++;
          log(`[self-heal] tur ${e.turn} — sebep: ${e.reason}`);
          break;
        case "diagnosis":
          log(`[teşhis] ${e.text}`);
          break;
        case "healed":
          log(`[self-heal] düzeldi: ${e.message}`);
          break;
        case "url":
          url = e.url;
          break;
        case "reflection":
          reflection = e.text ?? "";
          break;
        case "error":
          lastError = e.message ?? "bilinmeyen hata";
          log(`[hata] ${lastError}`);
          break;
        case "done":
          success = !!e.ok;
          url = e.url ?? url;
          if (typeof e.turns === "number") turns = e.turns;
          break;
      }

      // Ham olayı UI'a olduğu gibi geçir — hiçbir olay uydurulmuyor/gizlenmiyor.
      onEvent(e as AutoEvent);
    }
  }

  const transcript = logLines.join("\n");

  return {
    finalMsg: {
      role: "assistant",
      content:
        reflection ||
        (success
          ? `Uygulama ${turns} turda çalışır hale geldi: ${url}`
          : `Çalışır hale getirilemedi. Son hata: ${lastError || "bilinmiyor"}`),
      previewUrl: url ?? undefined,
      compileStatus: success ? "success" : "error",
      compileOutput: transcript.slice(-8000),
    } as Partial<Msg>,
    success,
    url,
    turns,
    files: Array.from(files.values()),
    transcript,
  };
}
