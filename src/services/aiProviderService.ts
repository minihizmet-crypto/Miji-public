// Mini AI browser adapter. Provider credentials and system instructions live in /api/chat.
import { securityHeaders, startBehaviorTracking } from "../lib/integrity";
if (typeof window !== "undefined") startBehaviorTracking();

export interface AIMessageContentPart {
  type: "text" | "image_url";
  text?: string;
  image_url?: { url: string };
}

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string | AIMessageContentPart[];
}

export interface AIResponseResult {
  text: string;
  provider: "openrouter" | "groq" | "nvidia" | "llm7" | "sambanova" | "supabase" | "fallback";
  model: string;
  keyIndex: number;
  usage?: { total?: number; input?: number; output?: number };
}

// Compatibility export only. Real keys must never be shipped to the browser.
export const GROQ_KEYS: string[] = [];

// Seçili özel Mini'nin adı + talimatı. Sistem mesajları sunucuya gönderilmediği için ayrı alanla iletilir.
let activePersona = "";
export function setActivePersona(text: string) { activePersona = String(text || "").slice(0, 2500); }

async function requestProxy(messages: AIMessage[], model: string, timeoutMs = 20000, effort = "", memory = "", plain = false): Promise<AIResponseResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/chatrequest", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", ...(localStorage.getItem("mini_ai_uid") ? { "x-user-id": localStorage.getItem("mini_ai_uid")! } : {}), ...securityHeaders() },
      body: JSON.stringify({ model, messages: plain ? messages : messages.filter((message) => message.role !== "system"), ...(plain ? { plain: true, max_tokens: 900 } : {}), ...(effort ? { effort } : {}), ...(memory ? { memory } : {}), ...(!plain && activePersona ? { persona: activePersona } : {}) }),
      signal: controller.signal,
    });
    const raw = await response.text();
    let data: any = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }
    if (!response.ok) throw new Error(data?.error || `Chat proxy HTTP ${response.status}`);
    const usage = data?.usage && typeof data.usage === "object" ? data.usage : undefined;
    const estimated = {
      total: (messages || []).reduce((acc, m) => acc + Math.ceil(String(m.content || "").length / 4), 0) + Math.ceil(String(data?.text || "").length / 4),
    };
    return { text: String(data.text || ""), provider: data.provider || "fallback", model: data.model || model, keyIndex: 1, usage: usage && typeof usage.total === "number" ? usage : estimated };
  } finally {
    window.clearTimeout(timer);
  }
}


/**
 * TRUE STREAMING: cevap üretilirken anlık (SSE) olarak gelir; her parça onDelta ile iletilir.
 */
export async function executeMultiProviderChatStream(
  messages: AIMessage[],
  preferredProvider: string,
  onDelta: (delta: string) => void,
  effort?: string,
  memory?: string
): Promise<AIResponseResult> {
  const model = preferredProvider || "joy";
  const controller = new AbortController();
  // Uzun yanıtlarda (site/kod üretimi) akışın yarıda kesilmemesi için üst sınırı 120 sn yap.
  const timer = window.setTimeout(() => controller.abort(), 120000);
  try {
    const response = await fetch("/chatrequest", {
      method: "POST",
      headers: {
        Accept: "text/event-stream",
        "Content-Type": "application/json",
        ...(localStorage.getItem("mini_ai_uid") ? { "x-user-id": localStorage.getItem("mini_ai_uid")! } : {}),
        ...securityHeaders(),
      },
      body: JSON.stringify({
        model,
        messages: messages.filter((message) => message.role !== "system"),
        stream: true,
        ...(effort ? { effort } : {}),
        ...(memory ? { memory } : {}),
        ...(activePersona ? { persona: activePersona } : {}),
      }),
      signal: controller.signal,
    });
    if (!response.ok || !response.body) {
      const raw = await response.text().catch(() => "");
      throw new Error(raw && raw !== "{}" ? raw : `Chat proxy HTTP ${response.status}`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;
        try {
          const json = JSON.parse(payload);
          if (typeof json.text === "string" && json.text) {
            text += json.text;
            onDelta(json.text);
          }
          if (json.done) {
            return { text, provider: json.provider || "stream", model: json.model || model, keyIndex: 1, usage: json.usage };
          }
        } catch (_) { /* kismi chunk yok say */ }
      }
    }
    // Akış bittiğinde: decoder'ı boşalt + newline'sız kalan SON satırı da işle.
    // (Aksi halde son kelime/parça kaybolur → "cevap yarıda kaldı" görüntüsü.)
    try {
      buffer += decoder.decode();
      const tail = buffer.trim();
      if (tail.startsWith("data:")) {
        const payload = tail.slice(5).trim();
        if (payload && payload !== "[DONE]") {
          const json = JSON.parse(payload);
          if (typeof json.text === "string" && json.text) {
            text += json.text;
            onDelta(json.text);
          }
        }
      }
    } catch (_) { /* yok say */ }

    return { text, provider: "stream", model, keyIndex: 1, usage: { total: Math.ceil(text.length / 4) } };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function executeBedrockChatStream(
  messages: AIMessage[],
  modelKey: string,
  onDelta: (delta: string) => void,
  thinking?: string,
  onReasoning?: (text: string) => void
): Promise<AIResponseResult & { reasoning?: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 120000);
  try {
    const response = await fetch("/chatrequest", {
      method: "POST",
      headers: {
        Accept: "text/event-stream",
        "Content-Type": "application/json",
        ...(localStorage.getItem("mini_ai_uid") ? { "x-user-id": localStorage.getItem("mini_ai_uid")! } : {}),
        ...securityHeaders(),
      },
      body: JSON.stringify({ model: "fast", bedrockModel: modelKey, messages, stream: true, max_tokens: 8192, ...(thinking ? { thinking } : {}) }),
      signal: controller.signal,
    });
    if (!response.ok || !response.body) {
      const raw = await response.text().catch(() => "");
      throw new Error(raw || `Bedrock HTTP ${response.status}`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let reasoning = "";
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;
        try {
          const json = JSON.parse(payload);
          if (typeof json.reasoning === "string" && json.reasoning) {
            reasoning += json.reasoning;
            onReasoning?.(json.reasoning);
          }
          if (typeof json.text === "string" && json.text) {
            text += json.text;
            onDelta(json.text);
          }
          if (json.done) {
            return { text, reasoning: reasoning || undefined, provider: json.provider || "bedrock" as any, model: json.model || modelKey, keyIndex: 1, usage: json.usage };
          }
        } catch (_) {}
      }
    }
    try {
      buffer += decoder.decode();
      const tail = buffer.trim();
      if (tail.startsWith("data:")) {
        const json = JSON.parse(tail.slice(5).trim());
        if (typeof json.text === "string" && json.text) { text += json.text; onDelta(json.text); }
      }
    } catch (_) {}
    return { text, reasoning: reasoning || undefined, provider: "bedrock" as any, model: modelKey, keyIndex: 1, usage: { total: Math.ceil(text.length / 4) } };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function executeMultiProviderChat(messages: AIMessage[], chosenModel?: string | { preferredProvider?: string; timeoutMs?: number; effort?: string; memory?: string; plain?: boolean }): Promise<AIResponseResult> {
  const model = typeof chosenModel === "string" && chosenModel ? chosenModel : typeof chosenModel === "object" && chosenModel?.preferredProvider ? chosenModel.preferredProvider : "nv:nvidia/nemotron-3-nano-30b-a3b";
  const effort = typeof chosenModel === "object" ? chosenModel?.effort || "" : "";
  const memory = typeof chosenModel === "object" ? chosenModel?.memory || "" : "";
  return requestProxy(messages, model, typeof chosenModel === "object" ? chosenModel.timeoutMs || 20000 : 20000, effort, memory, typeof chosenModel === "object" ? !!chosenModel.plain : false);
}

export async function callGroqVault(messages: AIMessage[], timeoutMs = 15000, _maxTokens = 4096): Promise<AIResponseResult> {
  return requestProxy(messages, "groq:llama-3.3-70b-versatile", timeoutMs);
}

export async function callOpenRouterVault(messages: AIMessage[], timeoutMs = 15000, targetModels?: string[]): Promise<AIResponseResult | null> {
  try { return await requestProxy(messages, targetModels?.[0] ? `or:${targetModels[0]}` : "or:openrouter/free", timeoutMs); } catch { return null; }
}

export async function callLLM7Vault(messages: AIMessage[], timeoutMs = 15000): Promise<AIResponseResult | null> {
  try { return await requestProxy(messages, "llm7:gemini-3.1-flash-lite", timeoutMs); } catch { return null; }
}

export async function callSambaNovaVault(messages: AIMessage[], timeoutMs = 15000): Promise<AIResponseResult | null> {
  try { return await requestProxy(messages, "samba:Meta-Llama-3.3-70B-Instruct", timeoutMs); } catch { return null; }
}

export async function callNvidia(messages: AIMessage[], model = "meta/llama-3.3-70b-instruct", timeoutMs = 30000): Promise<AIResponseResult> {
  return requestProxy(messages, `nv:${model}`, timeoutMs);
}

export function cleanAIOutput(text: string, allowThinking = true): string {
  let cleaned = String(text || "").replace(/\r/g, "").trim();
  if (!allowThinking) cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "");
  return cleaned.replace(/^```thinking[\s\S]*?```\s*/i, "").replace(/^```reasoning[\s\S]*?```\s*/i, "").trim();
}

export function isOutdatedResponse(text: string, query = ""): boolean {
  const value = String(text || "").toLowerCase();
  return !value.trim() || value.includes("model şu anda yanıt veremedi") || value.includes("failed to fetch") || (!!query && value.length < 8);
}

export async function generateNvidiaVideo(prompt: string, options: { duration?: number } = {}): Promise<{ url: string; model: string }> {
  const response = await fetch("/api/generate-video", { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ prompt: prompt.trim(), duration: options.duration || 5, width: 1152, height: 768 }) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 202) throw new Error(data?.error || `Video pipeline HTTP ${response.status}`);
  if (data.url) return { url: data.url, model: data.model || "Agnes Video" };
  if (!data.videoId) throw new Error("Agnes video task id döndürmedi.");
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const status = await fetch(`/api/video-status?video_id=${encodeURIComponent(data.videoId)}`, { headers: { Accept: "application/json" } });
    const statusData = await status.json().catch(() => ({}));
    if (!status.ok) throw new Error(statusData?.error || `Agnes status HTTP ${status.status}`);
    if (statusData.url) return { url: statusData.url, model: data.model || "Agnes Video" };
    if (statusData.status === "failed") throw new Error(statusData.error || "Agnes video üretimi başarısız oldu.");
  }
  throw new Error("Agnes video oluşturma zaman aşımına uğradı.");
}
