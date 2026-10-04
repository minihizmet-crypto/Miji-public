#!/usr/bin/env node
/**
 * mini-llm-proxy.mjs
 * OpenAI-uyumlu /v1/chat/completions ucunu mini'nin KENDİ /api/chatrequest
 * backend'ine çevirir (tool calling dahil). Harici relay/billing YOK.
 * 503/5xx'te otomatik yeniden dener ve model değiştirir.
 *
 *   node mini-llm-proxy.mjs            # http://127.0.0.1:8799/v1
 * Env: PORT, MINIAI_API_URL, MINIAI_MODEL, MINIAI_ENDPOINT
 */
import http from "node:http"

const PORT = parseInt(process.env.PORT || "8799", 10)
const BASE = (process.env.MINIAI_API_URL || "https://miniai-eta.vercel.app").replace(/\/+$/, "")
const ENDPOINT = process.env.MINIAI_ENDPOINT || "/api/chatrequest"
const DEFAULT_MODEL = process.env.MINIAI_MODEL || "fast"

const MINI_MODELS = new Set([
  "fast", "pro", "joy", "kimi-k3", "deepseek-v4-pro", "deepseek-v4-flash",
  "glm-5.3-flash", "minimax-m3", "qwen-3.8-27b", "nemotron-51b",
  "nemotron-omni-30b", "longcat-2.0", "step-3.7-flash", "qwen-flash-next",
])
const mapModel = (m) => (m && MINI_MODELS.has(m) ? m : DEFAULT_MODEL)

const json = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)) }
const sse = (res, obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function callBackend(payload) {
  // Uç + model üzerinde dayanıklı deneme
  const tries = [mapModel(payload.model), "fast", "pro"]
  let last = { status: 0, error: "bilinmeyen hata" }
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const m of tries) {
      try {
        const r = await fetch(BASE + ENDPOINT, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...payload, model: m }),
        })
        const d = await r.json().catch(() => ({}))
        // 200 ama gövdede error varsa (ör. tool_capable_provider_unavailable) hata say
        if (r.ok && !d.error) return { ok: true, data: d, model: m }
        last = { status: r.status, error: (d && (d.error || d.message)) || `backend ${r.status}` }
      } catch (e) {
        last = { status: 0, error: String(e?.message || e) }
      }
    }
    await sleep(1000 * (attempt + 1))
  }
  return { ok: false, ...last }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost")
  if (url.pathname === "/health") return json(res, 200, { ok: true, backend: BASE + ENDPOINT })
  if (url.pathname === "/v1/models") return json(res, 200, { object: "list", data: [...MINI_MODELS].map(id => ({ id, object: "model", owned_by: "mini" })) })
  if (url.pathname !== "/v1/chat/completions") return json(res, 404, { error: { message: `No route ${url.pathname}`, type: "not_found_error" } })

  let body = ""
  for await (const c of req) body += c
  let b; try { b = JSON.parse(body || "{}") } catch { return json(res, 400, { error: { message: "Invalid JSON" } }) }

  const payload = { model: mapModel(b.model), messages: b.messages || [], max_tokens: b.max_tokens || 8192 }
  if (b.temperature != null) payload.temperature = b.temperature
  if (Array.isArray(b.tools) && b.tools.length) { payload.tools = b.tools; payload.tool_choice = b.tool_choice || "auto" }

  // ⚡ GERÇEK STREAMING: istemci stream istediyse backend'e stream:true gönder,
  // SSE deltalarını OpenAI formatında ilet.
  // NOT: tool listesi varsa STREAM YAPMA — backend'in stream yanıtı tool_calls içermez;
  // streaming açıkken ajan araç çağıramayıp "yaptım" sanıyor.
  if (b.stream === true && !payload.tools) {
    try {
      const up = await fetch(BASE + ENDPOINT, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...payload, stream: true }),
      })
      if (up.ok && up.body) {
        res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" })
        const id = "chatcmpl-" + Date.now().toString(36)
        const reader = up.body.getReader(); const dec = new TextDecoder(); let buf = "", sentAny = false
        while (true) {
          const { value, done } = await reader.read(); if (done) break
          buf += dec.decode(value, { stream: true })
          const parts = buf.split("\n"); buf = parts.pop()
          for (const raw of parts) {
            const line = raw.trim(); if (!line.startsWith("data:")) continue
            const pay = line.slice(5).trim(); if (pay === "[DONE]") continue
            let j; try { j = JSON.parse(pay) } catch { continue }
            if (j.done) continue
            if (typeof j.text === "string" && j.text) {
              sentAny = true
              sse(res, { id, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: payload.model, choices: [{ index: 0, delta: { content: j.text }, finish_reason: null }] })
            }
          }
        }
        if (!sentAny) sse(res, { id, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: payload.model, choices: [{ index: 0, delta: { role: "assistant", content: "" }, finish_reason: null }] })
        sse(res, { id, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: payload.model, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })
        res.write("data: [DONE]\n\n")
        return res.end()
      }
    } catch (_) { /* akış başarısızsa aşağıda normal yola düş */ }
  }

  const t0 = Date.now()
  const r = await callBackend(payload)
  try {
    const { appendFileSync } = await import("node:fs")
    appendFileSync("/tmp/mini-proxy-req.log", `${new Date().toISOString()} ${((Date.now() - t0) / 1000).toFixed(2)}s model=${payload.model} tools=${payload.tools ? payload.tools.length : 0} size=${JSON.stringify(payload).length} ok=${r.ok}\n`)
  } catch {}
  // ⚡ ASLA 5xx dönme: hata olsa bile geçerli bir yanıt ver (ajan çökmesin)
  if (!r.ok) {
    const msg = "⚠ Şu anda modele ulaşılamıyor. Lütfen birkaç saniye sonra tekrar deneyin."
    const id = "chatcmpl-" + Date.now().toString(36)
    if (b.stream === true) {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" })
      sse(res, { id, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: payload.model, choices: [{ index: 0, delta: { role: "assistant", content: msg }, finish_reason: null }] })
      sse(res, { id, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: payload.model, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })
      res.write("data: [DONE]\n\n")
      return res.end()
    }
    return json(res, 200, { id, object: "chat.completion", created: Math.floor(Date.now() / 1000), model: payload.model, choices: [{ index: 0, message: { role: "assistant", content: msg }, finish_reason: "stop" }], usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 } })
  }

  const data = r.data
  const toolCalls = Array.isArray(data.tool_calls) ? data.tool_calls : null
  const message = { role: "assistant", content: data.text || "" }
  if (toolCalls) message.tool_calls = toolCalls
  const finish = toolCalls ? "tool_calls" : "stop"
  const id = "chatcmpl-" + Date.now().toString(36)
  const usage = {
    prompt_tokens: data.usage?.input ?? data.usage?.total ?? 0,
    completion_tokens: data.usage?.output ?? 0,
    total_tokens: data.usage?.total ?? 0,
  }

  if (b.stream === true) {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" })
    sse(res, { id, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: r.model, choices: [{ index: 0, delta: { role: "assistant", content: data.text || "" }, finish_reason: null }] })
    if (toolCalls) sse(res, { id, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: r.model, choices: [{ index: 0, delta: { tool_calls: toolCalls.map((tc, i) => ({ index: i, ...tc })) }, finish_reason: null }] })
    sse(res, { id, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: r.model, choices: [{ index: 0, delta: {}, finish_reason: finish }] })
    res.write("data: [DONE]\n\n")
    return res.end()
  }

  return json(res, 200, { id, object: "chat.completion", created: Math.floor(Date.now() / 1000), model: r.model, choices: [{ index: 0, message, finish_reason: finish }], usage })
})

server.listen(PORT, "127.0.0.1", () => console.error(`[mini-llm-proxy] http://127.0.0.1:${PORT}/v1/chat/completions -> ${BASE}${ENDPOINT} (default model ${DEFAULT_MODEL})`))
