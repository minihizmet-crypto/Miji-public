// Mini AI API adapter — herkese açık, dayanıklı (failover'lı).
// Mini'nin kendi /api/chatrequest ucunu kullanır. Sağlayıcı/uç hata verirse
// otomatik olarak yedek uçlara ve yedek modellere geçer.
const API_BASE = (process.env.MINIAI_API_URL || "https://miniai-eta.vercel.app").replace(/\/+$/, "")

// Uçlar sırayla denenir (aynı handler'ları farklı yollardan sunar).
const ENDPOINTS = (process.env.MINIAI_ENDPOINTS || "/api/chatrequest,/api/chat,/chatrequest")
  .split(",").map(s => s.trim()).filter(Boolean)

// Genel (anon) erişim anahtarı — sahip olmayan kullanıcılar için şart.
const HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
  apikey: process.env.MINIAI_API_KEY || "anon",
  Authorization: `Bearer ${process.env.MINIAI_API_KEY || "anon"}`,
}

export type Message = {
  role: "user" | "assistant" | "tool" | "system"
  content: string | null
  tool_calls?: any[]
  tool_call_id?: string
}
export type UsageInfo = { total?: number; used?: number; limit?: number; remaining?: number; input?: number; output?: number; tokens?: any }

// Sağlayıcı hata verirse denenecek yedek modeller (sırayla)
// Sadece ARAÇ (function-calling) destekleyen modeller yedek olarak kullanılır.
// (joy/kimi-k3/deepseek-v4-* yedek sağlayıcılara düşüp araç yeteneğini kaybediyordu.)
const FALLBACK_MODELS = (process.env.MINIAI_FALLBACK_MODELS || "fast,pro").split(",").map(s => s.trim()).filter(Boolean)
const NO_TOOL_PROVIDERS = new Set(["fallback", "supabase", "gemini-fallback", "prexzy-fallback", "prexzy"])
const UNREACHABLE = /ula\u015f\u0131lam\u0131yor|sa\u011flay\u0131c\u0131s\u0131na ula\u015f\u0131lam|provider request timed out|openai_error/i

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)) }

async function postOnce(endpoint: string, body: any, timeoutMs: number, extSignal?: AbortSignal): Promise<{ ok: true; data: any } | { ok: false; status: number; error: string; retryAfter?: number }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const onAbort = () => controller.abort()
  if (extSignal) { if (extSignal.aborted) controller.abort(); else extSignal.addEventListener("abort", onAbort, { once: true }) }
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, { method: "POST", headers: HEADERS, body: JSON.stringify(body), signal: controller.signal })
    const text = await res.text()
    let data: any = {}
    try { data = text ? JSON.parse(text) : {} } catch { data = { raw: text.slice(0, 300) } }
    if (!res.ok) {
      const retryAfter = Number(res.headers.get("retry-after")) || undefined
      return { ok: false, status: res.status, error: data?.error || data?.message || `HTTP ${res.status}`, retryAfter }
    }
    return { ok: true, data }
  } catch (e: any) {
    return { ok: false, status: 0, error: e?.name === "AbortError" ? "zaman aşımı" : (e?.message || String(e)) }
  } finally {
    clearTimeout(timer)
    if (extSignal) extSignal.removeEventListener("abort", onAbort)
  }
}

/** Uçlar ve yedek modeller üzerinde dolaşan dayanıklı istek. */
async function request(body: any, timeoutMs: number, retries = 3, signal?: AbortSignal, validate?: (d: any) => boolean): Promise<any> {
  const models = Array.from(new Set([body.model, ...FALLBACK_MODELS, DEFAULT_MODEL]))
  const wantsTools = Array.isArray(body.tools) && body.tools.length > 0
  let lastErr = "bilinmeyen hata"
  for (let attempt = 0; attempt < retries; attempt++) {
    if (signal?.aborted) throw new Error("durduruldu")
    for (const endpoint of ENDPOINTS) {
      for (const m of models) {
        if (signal?.aborted) throw new Error("durduruldu")
        const r = await postOnce(endpoint, { ...body, model: m }, timeoutMs, signal)
        if (r.ok) {
          const d = r.data
          // 1) "ulaşılamıyor" / sağlayıcı hatası metni → gerçek hata say, sıradakini dene
          const txt = typeof d?.text === "string" ? d.text : ""
          if (UNREACHABLE.test(txt)) { lastErr = txt.slice(0, 120); continue }
          // 2) Araç istendi ama yedek (araçsız) sağlayıcı döndü → geçersiz, sıradakini dene
          if (wantsTools && !(Array.isArray(d?.tool_calls) && d.tool_calls.length) && NO_TOOL_PROVIDERS.has(String(d?.provider || ""))) {
            lastErr = "araç desteklemeyen yedek sağlayıcı: " + d.provider; continue
          }
          if (validate && !validate(d)) { lastErr = "geçersiz yanıt"; continue }
          return d
        }
        lastErr = r.error
        // 429: bekle ve tekrar dene (aynı uç + model)
        if (r.status === 429) {
          const wait = Math.min(r.retryAfter ? r.retryAfter * 1000 : (attempt + 1) * 3000, 15000)
          await sleep(wait)
        }
        // 4xx (429/413 hariç): model/uç değiştirmek faydasız → sonrakine geç, yine de dene
        if (r.status === 401 || r.status === 403) break
      }
    }
    if (attempt < retries - 1) await sleep((attempt + 1) * 1500)
  }
  throw new Error(lastErr)
}

export async function chat(model: string, messages: Message[], _retries = 3, signal?: AbortSignal): Promise<{ text: string; usage: UsageInfo }> {
  const data = await request({ model, messages, max_tokens: 8192 }, 90000, 3, signal,
    (d) => !!(d && typeof d.text === "string" && d.text.trim() && !UNREACHABLE.test(d.text)))
  return { text: data.text || "", usage: data.usage || { total: 0 } }
}

export type ToolDef = { type: "function"; function: { name: string; description: string; parameters: any } }
export type ToolCallResult = { id: string; name: string; arguments: any }

export async function chatWithTools(model: string, messages: Message[], tools: ToolDef[], _retries = 3, signal?: AbortSignal): Promise<{ text: string; toolCalls: ToolCallResult[] | null; usage: UsageInfo }> {
  const data = await request({ model, messages, tools, max_tokens: 4096 }, 120000, 3, signal)
  let toolCalls: ToolCallResult[] | null = null
  if (Array.isArray(data.tool_calls) && data.tool_calls.length > 0) {
    toolCalls = data.tool_calls.map((tc: any) => ({
      id: tc.id || "",
      name: (tc.function?.name || "").replace(/<\|channel\|>\w+/g, "").trim(),
      arguments: typeof tc.function?.arguments === "string"
        ? (() => { try { return JSON.parse(tc.function.arguments) } catch { return {} } })()
        : tc.function?.arguments || {},
    }))
  }
  return { text: data.text || "", toolCalls, usage: data.usage || { total: 0 } }
}

// Yalnızca gerçekten çalışan + ARAÇ destekli modeller (bozuklar çıkarıldı).
// Gerçek model adları (CLI'da takma ad yerine gösterilir)
export const MODEL_LABELS: Record<string, string> = {
  fast: "Qwen3.8-Flash-Next",
  pro: "glm-5.3-flash",
  joy: "glm-5.3-flash",
  "qwen-flash-next": "Qwen3.8-Flash-Next",
  "deepseek-v4-flash": "DeepSeek-V4-Flash",
}
export const modelLabel = (id: string): string => MODEL_LABELS[id] || id

export const MODEL_LIST = [
  "fast", "pro", "joy", "glm-5.3-flash", "qwen-3.8-27b", "longcat-2.0", "step-3.7-flash",
]
export async function getModels(): Promise<Array<{ id: string; provider: string }>> {
  return MODEL_LIST.map(id => ({ id, provider: "mini" }))
}
export const DEFAULT_MODEL = process.env.MINIAI_MODEL || "fast"
