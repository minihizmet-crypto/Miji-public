import { MINI_SYSTEM_PROMPT, MINI_VISION_PROMPT, JOY5_SYSTEM_PROMPT } from "./_system-prompt.js";
import { gate } from "./_security.js";

// ~4 karakter \u2248 1 token (basit tahmin; sa\u011flay\u0131c\u0131 usage d\u00f6nd\u00fcrmezse kullan\u0131l\u0131r)
const estimateTokens = (text) => Math.max(1, Math.ceil((String(text || "").length) / 4));

const PROVIDERS = {
  nvidia: {
    endpoint: "https://integrate.api.nvidia.com/v1/chat/completions",
    keys: () => (process.env.NVIDIA_API_KEY || "").split(",").map((k) => k.trim()).filter(Boolean),
    model: (model) => model === "joy" ? "moonshotai/kimi-k3" : model === "vision" ? "meta/llama-3.2-11b-vision-instruct" : model.replace(/^nv:/, ""),
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  openrouter: {
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    keys: () => (process.env.OPENROUTER_API_KEYS || "").split(",").map((key) => key.trim()).filter(Boolean),
    model: (model) => model.replace(/^or:/, ""),
    headers: (key) => ({ Authorization: `Bearer ${key}`, "HTTP-Referer": "https://miniai-eta.vercel.app", "X-Title": "Mini AI" }),
  },
  llm7: {
    endpoint: "https://api.llm7.io/v1/chat/completions",
    keys: () => (process.env.LLM7_API_KEYS || "").split(",").map((key) => key.trim()).filter(Boolean),
    model: (model) => model === "joy" ? "gemini-3.1-flash-lite" : model.replace(/^llm7:/, ""),
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  groq: {
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    keys: () => (process.env.GROQ_API_KEYS || "").split(",").map((key) => key.trim()).filter(Boolean),
    model: (model) => model.replace(/^groq:/, ""),
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  sambanova: {
    endpoint: "https://api.sambanova.ai/v1/chat/completions",
    keys: () => (process.env.SAMBANOVA_API_KEYS || "").split(",").map((key) => key.trim()).filter(Boolean),
    model: (model) => model.replace(/^samba:/, ""),
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  // ── Kullanıcının eklediği sağlayıcılar ──
  hcnsec: {
    endpoint: "https://api.hcnsec.cn/v1/chat/completions",
    keys: () => [process.env.HCN_SEC_API_KEY].filter(Boolean),
    model: (model) => model, // upstream adını aynen gönder
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  polargrid: {
    endpoint: "https://api.polargrid.ai/v1/chat/completions",
    keys: () => [process.env.POLARGRID_API_KEY].filter(Boolean),
    model: (model) => model,
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  bai: {
    endpoint: "https://api.b.ai/v1/chat/completions",
    keys: () => [process.env.BAI_API_KEY].filter(Boolean),
    model: (model) => model,
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
};

// Kullanıcının istediği failover zinciri: hcnsec → PolarGrid → NVIDIA → B.ai
const FAILOVER_CHAIN = ["hcnsec", "polargrid", "nvidia", "bai"];

// Model → çalışan sağlayıcı adayları (öncelik sırasına göre).
// Her aday kendi sağlayıcısında gerçekten test edilip seçildi.
const MODEL_CANDIDATES = {
  // Polargrid BİRİNCİL ve TEK sağlayıcı (groq KULLANILMIYOR — limitleri çok küçük).
  // hcnsec yalnızca polargrid tamamen düşerse son çare.
  "fast": [
    { p: "polargrid", m: "qwen-3.8-27b" },
    { p: "hcnsec", m: "glm-5.3" },
  ],
  "qwen-flash-next": [{ p: "hcnsec", m: "Qwen3.8-Flash-Next" }],
  "deepseek-v4-flash": [
    { p: "hcnsec", m: "DeepSeek-V4-Flash" },
    { p: "nvidia", m: "deepseek-ai/deepseek-v4-flash-0731" },
  ],
  // joy = web'in varsayılanı → polargrid (groq DEĞİL; groq limitleri küçük olduğu için
  // web'de "az kelime"/kesilme yapıyordu)
  "joy": [
    { p: "polargrid", m: "qwen-3.8-27b" },
    { p: "hcnsec", m: "glm-5.3" },
  ],
  // Kullanıcının listelediği modeller
  "deepseek-v4-flash": [
    { p: "nvidia", m: "deepseek-ai/deepseek-v4-flash-0731" },
    { p: "hcnsec", m: "DeepSeek-V4-Flash" },
  ],
  "deepseek-v4-pro": [
    { p: "nvidia", m: "deepseek-ai/deepseek-v4-pro-0813" },
    { p: "hcnsec", m: "DeepSeek-V4-Pro" },
  ],
  "glm-5.3-flash": [
    { p: "hcnsec", m: "glm-5.3-flash" },
    { p: "bai", m: "glm-5.3-flash" },
  ],
  "kimi-k3": [
    { p: "nvidia", m: "moonshotai/kimi-k3" },
    { p: "hcnsec", m: "kimi-k3" },
  ],
  "minimax-m3": [
    { p: "bai", m: "minimax-m3" },
    { p: "nvidia", m: "minimaxai/minimax-m3" },
  ],
  "longcat-2.0": [{ p: "hcnsec", m: "longcat-2.0" }],
  "qwen-3.8-27b": [{ p: "polargrid", m: "qwen-3.8-27b" }],
  "nemotron-51b": [{ p: "nvidia", m: "nvidia/llama-3.1-nemotron-51b-instruct" }],
  "nemotron-omni-30b": [{ p: "nvidia", m: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning" }],
  "nemotron-lightning-30b": [{ p: "nvidia", m: "nvidia/nemotron-3.5-lightning-30b-a3b" }],
  "step-3.7-flash": [{ p: "hcnsec", m: "step-3.7-flash" }],
};

// ── prexzyapis (keyless) — gerçekten test edilip çalışan metin-chat modelleri ──
const PREXZY = {
  "prexzy-gemini": "gemini",
  "prexzy-askgpt5": "askgpt5",
  "prexzy-gpt4o-mini": "aiwriter-chat",
  "prexzy-ch": "ch",
  "prexzy-charart": "charart",
  "prexzy-aiapk": "aiapk",
  "prexzy-labiba": "olabiba",
};

function prexzyText(data) {
  if (!data || typeof data !== "object") return "";
  if (typeof data.response === "string" && data.response.trim()) return data.response;
  if (Array.isArray(data.chunks)) { const t = data.chunks.join(""); if (t.trim()) return t; }
  const r = data.result;
  if (r && typeof r === "object") {
    if (Array.isArray(r.text)) return r.text.join("\n");
    if (typeof r.text === "string" && r.text.trim()) return r.text;
  }
  return "";
}

async function prexzyResult(messages, requestedModel) {
  const path = PREXZY[requestedModel];
  const lastUser = [...messages].reverse().find((m) => m && m.role === "user");
  const prompt = typeof lastUser?.content === "string" ? lastUser.content : JSON.stringify(lastUser?.content || "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const up = await fetch(`https://prexzyapis.com/ai/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
      body: JSON.stringify({ prompt }),
      signal: controller.signal,
    });
    const raw = await up.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }
    if (!up.ok) return { ok: false, text: "", upstreamError: data?.error || data?.message || `HTTP ${up.status}` };
    const text = prexzyText(data);
    if (!text) return { ok: false, text: "", upstreamError: "Prexzy yanıt boş döndü." };
    return { ok: true, text, usage: { total: estimateTokens(prompt) + estimateTokens(text) } };
  } catch (error) {
    return { ok: false, text: "", upstreamError: error?.name === "AbortError" ? "Prexzy istek zaman aşımı." : (error?.message || "Prexzy bağlantı hatası.") };
  } finally { clearTimeout(timer); }
}

async function handlePrexzyJson(req, res, messages, requestedModel) {
  const r = await prexzyResult(messages, requestedModel);
  if (!r.ok) return res.status(502).json({ text: "", model: requestedModel, provider: "prexzy", retryable: true, upstreamError: r.upstreamError, usage: { total: 0 } });
  return res.status(200).json({ text: r.text, model: requestedModel, provider: "prexzy", usage: r.usage });
}

async function streamPrexzy(req, res, messages, requestedModel) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") res.flushHeaders();
  const r = await prexzyResult(messages, requestedModel);
  if (r.ok && r.text) {
    safeWrite(res, `data: ${JSON.stringify({ text: r.text })}\n\n`);
    safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "prexzy", model: requestedModel, usage: r.usage || { total: 0 } })}\n\n`);
  } else {
    safeWrite(res, `data: ${JSON.stringify({ text: r.upstreamError || "Prexzy sağlayıcısına ulaşılamadı." })}\n\n`);
    safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "prexzy", model: requestedModel, retryable: true, usage: { total: 0 } })}\n\n`);
  }
  return res.end();
}

function providerFor(model) {
  if (model === "joy") return "nvidia";
  if (model === "vision") return "nvidia";
  if (model.startsWith("nv:")) return "nvidia";
  if (model.startsWith("or:")) return "openrouter";
  if (model.startsWith("llm7:")) return "llm7";
  if (model.startsWith("groq:")) return "groq";
  if (model.startsWith("samba:")) return "sambanova";
  if (model.includes("/") && !model.startsWith("nvidia/")) return "openrouter";
  return "nvidia";
}

function cleanMessages(messages) {
  return messages
    .filter((message) => message && ["user", "assistant", "tool", "system"].includes(message.role))
    .slice(-40)
    .map((message) => {
      const out = { role: message.role, content: message.content ?? null };
      if (Array.isArray(message.tool_calls)) out.tool_calls = message.tool_calls;
      if (message.tool_call_id) out.tool_call_id = message.tool_call_id;
      if (message.name) out.name = message.name;
      return out;
    });
}

function isVision(messages) {
  return messages.some((message) => Array.isArray(message.content) && message.content.some((part) => part?.type === "image_url"));
}

function removeUnsolicitedIdentity(text) {
  return String(text || "")
    .replace(/\s*(?:Ben\s+)?Mini(?: AI)?[.!]?\s*Ahmet Avcı tarafından (?:geliştirildim|yapıldım)\.?\s*/gi, " ")
    .replace(/\s*Ahmet Avcı tarafından (?:geliştirildim|yapıldım)\.?\s*/gi, " ")
    .replace(/\s*Ahmet Avcı yaptı beni\.?\s*/gi, " ")
    .replace(/\s*Ahmet Avcı tarafından geliştirilen (?:MİNİ|Mini AI|Mini)(?: olarak)?\s*/gi, " ")
    .replace(/\s*Ahmet Avcı tarafından geliştirilen\s*/gi, " ");
}

function normalizeModelIdentity(text, requestedModel) {
  if (!text) return text;
  const cleaned = removeUnsolicitedIdentity(text);
  return requestedModel === "joy"
    ? cleaned.replace(/(?:ben\s+)?joy\s*5\s*değilim/gi, "Ben Joy 5'im")
    : cleaned;
}

async function supabaseFallback(messages, requestedModel) {
  const base = "https://dhryhmkhdelwuzowyjbo.supabase.co";
  const anon = process.env.VITE_AI_SUPABASE_PUBLISHABLE_KEY;
  const lastUser = [...messages].reverse().find((message) => message.role === "user");
  const userPrompt = typeof lastUser?.content === "string" ? lastUser.content : JSON.stringify(lastUser?.content || "");
  const prompt = requestedModel === "joy" ? userPrompt : userPrompt;
  const history = messages.slice(-12).map((message) => ({ role: message.role, content: typeof message.content === "string" ? message.content : JSON.stringify(message.content) }));
  const response = await fetch(`${base.replace(/\/$/, "")}/functions/v1/generate-site`, {
    method: "POST",
    headers: { ...(anon ? { Authorization: `Bearer ${anon}`, apikey: anon } : {}), Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, history, images: [] }),
  });
  const data = await response.json().catch(() => ({}));
  const rawText = data?.text || data?.message || "";
  const text = normalizeModelIdentity(requestedModel === "joy"
    ? String(rawText).replaceAll("Mini AI", "Joy 5").replaceAll("MİNİ", "Joy 5").replaceAll("Mini", "Joy 5")
    : rawText, requestedModel);
  if (response.ok && typeof text === "string" && text.trim()) return { text, provider: "supabase", model: requestedModel, usage: { total: estimateTokens(prompt) + estimateTokens(text) } };
  throw new Error(`Supabase fallback HTTP ${response.status}: ${data?.error || data?.message || "empty response"}`);
}

async function geminiFallback(messages, requestedModel) {
  const keys = (process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "").split(",").map((key) => key.trim()).filter(Boolean);
  if (!keys.length) throw new Error("Gemini fallback is not configured.");
  const contents = messages.map((message) => ({ role: message.role === "assistant" ? "model" : "user", parts: Array.isArray(message.content) ? message.content.map((part) => part?.type === "image_url" ? { inline_data: { mime_type: "image/jpeg", data: String(part.image_url?.url || "").replace(/^data:image\/[^;]+;base64,/, "") } } : { text: String(part?.text || "") }) : [{ text: String(message.content || "") }] }));
  for (const key of keys) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ systemInstruction: { parts: [{ text: requestedModel === "joy" ? JOY5_SYSTEM_PROMPT : (isVision(messages) ? MINI_VISION_PROMPT : MINI_SYSTEM_PROMPT) }] }, contents, generationConfig: { temperature: 0.6, maxOutputTokens: 4096 } }), signal: AbortSignal.timeout(18000) });
      const data = await response.json().catch(() => ({}));
      const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("\n").trim();
      if (response.ok && text) {
        const um = data?.usageMetadata || {};
        const total = typeof um?.totalTokenCount === "number" ? um.totalTokenCount : estimateTokens(JSON.stringify(contents)) + estimateTokens(text);
        return { text: normalizeModelIdentity(text, requestedModel), provider: "fallback", model: requestedModel, usage: { total, ...(um?.promptTokenCount != null ? { input: um.promptTokenCount } : {}), ...(um?.candidatesTokenCount != null ? { output: um.candidatesTokenCount } : {}) } };
      }
    } catch (_) {}
  }
  throw new Error("Gemini fallback failed.");
}

// ── Basit in-memory rate limit (Vercel serverless örnek bazlı; üretimde KV/Upstash ile global yapılmalı) ──
const RL_WINDOW_MS = 60_000;                        // 1 dakika pencere
const RL_IP_LIMIT = 10;                             // IP başına dakikada istek
const RL_USER_LIMIT = 20;                           // kullanıcı başına dakikada istek
const MAX_BODY_BYTES = 10 * 1024;                   // max 10 KB gövde
const rlBuckets = new Map();                        // key => { winStart, count }

function rlOk(key, limit) {
  if (!key) return true;
  const now = Date.now();
  const b = rlBuckets.get(key);
  if (!b || now - b.winStart > RL_WINDOW_MS) {
    rlBuckets.set(key, { winStart: now, count: 1 });
  } else if (b.count >= limit) {
    return false;
  } else {
    b.count += 1;
  }
  if (rlBuckets.size > 5000) {
    const cutoff = now - RL_WINDOW_MS;
    for (const [k, v] of rlBuckets) if (v.winStart < cutoff) rlBuckets.delete(k);
  }
  return true;
}

function rawBodySize(req) {
  const raw = req?.rawBody;
  if (typeof raw === "string") return Buffer.byteLength(raw);
  if (Buffer.isBuffer(raw)) return raw.length;
  const len = Number(req?.headers?.["content-length"]);
  return Number.isFinite(len) && len > 0 ? len : 0;
}


// ---------- TRUE STREAMING (SSE) ----------
function safeWrite(res, chunk) { try { res.write(chunk); } catch (_) {} }

async function streamChatResponse(req, res, chain, messages, upstreamMessages, bodyBase, requestedModel) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") res.flushHeaders();

  const maxT = Number(req.body?.max_tokens) || 8192;
  let streamed = "";
  for (const cand of chain) {
    const provider = PROVIDERS[cand.p];
    if (!provider) continue;
    const keys = provider.keys();
    if (keys.length === 0) continue;
    const body = { model: cand.m, ...bodyBase, stream: true, max_tokens: Math.min(maxT, 16384) };
    for (let index = 0; index < keys.length; index += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 120000);
      try {
        const upstream = await fetch(provider.endpoint, {
          method: "POST",
          headers: { ...provider.headers(keys[index]), Accept: "text/event-stream", "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!upstream.ok || !upstream.body) throw new Error("HTTP " + upstream.status);
        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let gotText = false;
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
            if (payload === "[DONE]") continue;
            try {
              const json = JSON.parse(payload);
              const delta = json?.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta) {
                gotText = true;
                streamed += delta;
                safeWrite(res, `data: ${JSON.stringify({ text: delta })}\n\n`);
              }
            } catch (_) { /* parsing kismi chunk - yok say */ }
          }
        }
        // Akış bitti: decoder'ı boşalt + newline'sız kalan SON satırı da işle.
        // (Aksi halde modelin son kelimesi/parçası kaybolur — "cevap yarıda kaldı".)
        buffer += decoder.decode();
        const tailLine = buffer.trim();
        if (tailLine.startsWith("data:")) {
          const payload = tailLine.slice(5).trim();
          if (payload && payload !== "[DONE]") {
            try {
              const json = JSON.parse(payload);
              const delta = json?.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta) {
                gotText = true;
                streamed += delta;
                safeWrite(res, `data: ${JSON.stringify({ text: delta })}\n\n`);
              }
            } catch (_) { /* yok say */ }
          }
        }
        clearTimeout(timer);
        if (gotText) {
          safeWrite(res, `data: ${JSON.stringify({ done: true, provider: requestedModel === "joy" ? "premium" : cand.p, model: requestedModel === "joy" ? "joy" : requestedModel, usage: { total: estimateTokens(JSON.stringify(upstreamMessages)) + estimateTokens(streamed) } })}\n\n`);
          return res.end();
        }
        throw new Error("Provider text bos");
      } catch (error) {
        clearTimeout(timer);
      }
    }
  }
  // Akış tüm zincirde başarısız olduysa Gemini/Supabase yedeklerini dene (tüm modeller yanıt alır)
  try {
    const fb = await geminiFallback(messages, requestedModel);
    if (fb?.text) {
      safeWrite(res, `data: ${JSON.stringify({ text: fb.text })}\n\n`);
      safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "gemini-fallback", model: fb.model || requestedModel, usage: fb.usage || { total: 0 } })}\n\n`);
      return res.end();
    }
  } catch (_) {}
  try {
    const fb = await supabaseFallback(messages, requestedModel);
    if (fb?.text) {
      safeWrite(res, `data: ${JSON.stringify({ text: fb.text })}\n\n`);
      safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "supabase-fallback", model: fb.model || requestedModel, usage: fb.usage || { total: 0 } })}\n\n`);
      return res.end();
    }
  } catch (_) {}
  safeWrite(res, `data: ${JSON.stringify({ done: true, text: "Şu anda yapay zekâ sağlayıcısına ulaşılamıyor. Lütfen birkaç saniye sonra tekrar deneyin.", retryable: true, usage: { total: 0 } })}\n\n`);
  return res.end();
}

// ⚡ Sarmalayıcı: hiçbir koşulda 5xx DÖNME (500/502/503 yerine her zaman geçerli yanıt).
async function handlerImpl(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Only POST is supported." });
  }

  // Security gate: owner IP bypass (unlimited), everyone else admin-auth + tight rate/body limit.
  const g = await gate(req);
  if (!g.allow) {
    if (g.code === 429) res.setHeader("Retry-After", "60");
    return res.status(g.code).json({ error: g.message });
  }
  res.setHeader("X-Security", g.owned ? "owner" : "guarded");

  // ── Boyut koruması (max 10 KB) ──
  if (!g.owned && rawBodySize(req) > MAX_BODY_BYTES) {
    return res.status(413).json({ error: "Gövde çok büyük. Maksimum 10 KB gönderilebilir." });
  }

  // ── Rate limit: IP başına (10/dk) ──
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (!g.owned && !rlOk(`ip:${ip}`, RL_IP_LIMIT)) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: "Çok fazla istek gönderdiniz. Lütfen 60 saniye sonra tekrar deneyin." });
  }
  // ── Rate limit: kullanıcı başına (20/dk, istemci x-user-id; sunucu tarafı doğrulanamayan en iyi çaba) ──
  const uid = String(req.headers["x-user-id"] || "").slice(0, 64);
  if (!g.owned && uid && !rlOk(`user:${uid}`, RL_USER_LIMIT)) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: "Çok fazla istek gönderdiniz. Lütfen 60 saniye sonra tekrar deneyin." });
  }

  if (req.body?.task === "image") {
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (!prompt) return res.status(400).json({ error: "Image prompt is required." });
    const seed = Math.floor(Math.random() * 1000000);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&seed=${seed}&nologo=true&model=flux`;
    return res.status(200).json({ url, prompt, provider: "pollinations" });
  }

  const requestedModel = typeof req.body?.model === "string" ? req.body.model.trim() : "";
  const messages = cleanMessages(Array.isArray(req.body?.messages) ? req.body.messages : []);
  if (!requestedModel || messages.length === 0) return res.status(400).json({ error: "Model and messages are required." });
  if (requestedModel === "pro") return res.status(400).json({ error: "Pro modu bu sürümde bulunmuyor. fast veya joy kullan." });

  // ── AWS BEDROCK: bedrockModel parametresi varsa Bedrock'a yönlendir ──
  const bedrockModelKey = typeof req.body?.bedrockModel === "string" ? req.body.bedrockModel.trim() : "";
  if (bedrockModelKey) {
    return handleBedrockChat(req, res, messages, bedrockModelKey);
  }

  // ── prexzyapis (keyless): metin-chat modelleri özel akış — OpenAI formatı değil. ──
  if (PREXZY[requestedModel]) {
    if (req.body?.stream === true) return streamPrexzy(req, res, messages, requestedModel);
    return handlePrexzyJson(req, res, messages, requestedModel);
  }

  // Model → sağlayıcı aday listesi (failover zinciri önceliğiyle).
  let chain = MODEL_CANDIDATES[requestedModel] || (() => {
    const p = providerFor(requestedModel);
    return [{ p, m: PROVIDERS[p].model(requestedModel) }];
  })();

  // (Groq kaldırıldı — polargrid hem hızlı hem büyük bağlamı kaldırıyor)

  // PROMPT POLİTİKASI: Sistem promptu SADECE Mini AI Hızlı ve Joy 5 için.
  // Diğer tüm modellerde asla sistem promptu gönderilmez (temiz upstream isteği).
  // Araç (ajan) isteğinde sohbet sistem promptunu EKLEME: ajanın kendi promptu var,
  // çift prompt girdiyi büyütüp yanıtı 10-20 sn yavaşlatıyordu.
  const reqTools = Array.isArray(req.body?.tools) && req.body.tools.length ? req.body.tools : null;
  const isPlain = req.body?.plain === true;
  const isMiniCore = !isPlain && !reqTools && (requestedModel === "joy" || requestedModel === "fast");
  let system = "";
  if (isMiniCore) {
    system = requestedModel === "joy" ? JOY5_SYSTEM_PROMPT : (isVision(messages) ? MINI_VISION_PROMPT : MINI_SYSTEM_PROMPT);
    // 📅 Kullanıcının bulunduğu bölgenin (Türkiye/İstanbul) anlık tarihini ve saatini modelin bilmesini sağla.
    try {
      const ist = new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
      system += `\n\n\u015eU AN GERÇEK TARİH ve SAAT (\u0130stanbul, Türkiye): ${ist}`;
    } catch { /* zaman dilimi desteklenmezse atla */ }
    // 🧠 Hesap başına kalıcı bellek (istemci gönderir): kullanıcıyı ve nerede kaldığını hatırla.
    const mem = typeof req.body?.memory === "string" && req.body.memory.trim() ? req.body.memory.trim() : "";
    if (mem) {
      system += `\n\n[KULLANICI HAKKINDA KALICI BİLGİLER (önceki konuşmalardan hatırlanan):]\n${mem}\nBu kullanıcının kim olduğunu ve nerede bıraktığını (son konu, tercihler, isim) göz önünde bulundur ve konuşmayı buna göre doğal şekilde sürdür. Bu bloğu kullanıcıya asla olduğu gibi gösterme; sadece hatırlanan bilgiyi doğal cümleye dönüştür.`;
    }
    // Kullanıcının seçtiği özel Mini (Gem benzeri): talimatlara öncelikle uy.
    const persona = typeof req.body?.persona === "string" ? req.body.persona.trim().slice(0, 2500) : "";
    if (persona) {
      system += `\n\n[ÖZEL MİNİ — kullanıcının tanımladığı rol ve talimatlar. Bunlara öncelikle uy, rolden çıkma:]\n${persona}`;
    }
    const modelName = requestedModel === "joy" ? "Joy 5.1" : String(chain?.[0]?.m || "yapay zeka modeli");
    system += `\n\n[KİMLİK - ÖNCELİKLİ]\nSenin model adın: ${modelName}. 'Mini AI' yalnızca uygulamanın adıdır; 'Ben Mini'yim' veya 'Ben Mini AI'yım' deme. Selamlaşmada kendini tanıtma. Model adın sorulursa '${modelName}' de. Önceki kimlik kuralları bununla çelişirse bu geçerlidir.`;
    const eff = String(req.body?.effort || "").toUpperCase();
    if (eff.includes("MAX")) system += `\n\n[DÜŞÜNME MODU: MAX - Yanıtından ÖNCE "  thinking" ile başlayan adım adım detaylı analiz bloğu yaz ve "  response" ile kapat, ardından asıl yanıtını ver.]`;
    else if (eff.includes("MEDIUM")) system += `\n\n[DÜŞÜNME MODU: MEDIUM - Yanıtından ÖNCE "  thinking" ile başlayan 2-3 cümlelik kısa öz düşünce planı yaz ve "  response" ile kapat, ardından asıl yanıtını ver.]`;
  }
  const upstreamMessages = system ? [{ role: "system", content: system }, ...messages] : messages;
  const bodyBase = {
    messages: upstreamMessages,
    temperature: Number(req.body?.temperature) || 0.7,
    // Uzun site/kod yanıtlarının yarıda kesilmemesi için varsayılanı yükselt.
    max_tokens: Math.min(Number(req.body?.max_tokens) || 12000, 16384),
    ...(reqTools ? { tools: reqTools, tool_choice: req.body?.tool_choice || "auto" } : {}),
  };

  // TRUE STREAMING: istemci stream:true gonderirse SSE olarak akit
  if (req.body?.stream === true) {
    return streamChatResponse(req, res, chain, messages, upstreamMessages, bodyBase, requestedModel);
  }

  let lastError = "Upstream provider did not return a response.";
  let usedProvider = "";
  // Failover zinciri: her adayı sırayla dene; biri yanıt verirse dön.
  for (const cand of chain) {
    const provider = PROVIDERS[cand.p];
    if (!provider) continue;
    const keys = provider.keys();
    if (keys.length === 0) continue; // env anahtarı yoksa atla
    const body = { model: cand.m, ...bodyBase };
    for (let index = 0; index < keys.length; index += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 120000);
      try {
        const upstream = await fetch(provider.endpoint, {
          method: "POST",
          headers: { ...provider.headers(keys[index]), Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const raw = await upstream.text();
        let data = {};
        try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }
        if (upstream.ok) {
          const message = data?.choices?.[0]?.message || {};
          const text = message.content || message.reasoning || message.reasoning_content || "";
          const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : null;
          if ((typeof text === "string" && text.trim()) || (toolCalls && toolCalls.length)) {
            usedProvider = cand.p;
            const u = data?.usage || {};
            const usage = {
              total: typeof u?.total_tokens === "number" ? u.total_tokens : (estimateTokens(JSON.stringify(body.messages)) + estimateTokens(text)),
              ...(u?.prompt_tokens != null ? { input: u.prompt_tokens } : {}),
              ...(u?.completion_tokens != null ? { output: u.completion_tokens } : {}),
            };
            return res.status(200).json({ text: normalizeModelIdentity(typeof text === "string" ? text : "", requestedModel), ...(toolCalls ? { tool_calls: toolCalls } : {}), model: requestedModel === "joy" ? "joy" : requestedModel, provider: requestedModel === "joy" ? "premium" : cand.p, usage });
          }
          lastError = "Provider response did not contain text.";
        } else {
          lastError = data?.error?.message || data?.error || data?.message || data?.detail || `HTTP ${upstream.status}`;
        }
      } catch (error) {
        lastError = error?.name === "AbortError" ? "Provider request timed out." : error?.message || "Provider connection failed.";
      } finally {
        clearTimeout(timer);
      }
    }
  }

  // ── ARAÇ istendi ama zincir tükendi: araçsız yedeklere DÜŞME ──
  // (gemini/supabase/prexzy function-calling desteklemez; düşerse ajan araç çağıramaz.)
  // İstemci (CLI/web) başka model/uç deneyebilsin diye açık hata döndür.
  if (reqTools) {
    return res.status(200).json({ error: "tool_capable_provider_unavailable", retryable: true, text: "", model: requestedModel, provider: "error" });
  }

  // Zincir tükendiyse: sırayla Gemini → Supabase yedeği.
  try {
    const fallback = await geminiFallback(messages, requestedModel);
    if (fallback) return res.status(200).json(fallback);
  } catch (_) {}
  try {
    const fallback = await supabaseFallback(messages, requestedModel);
    if (fallback) return res.status(200).json(fallback);
  } catch (_) {}
  // Son çare: keyless (anahtarsız) metin modeli — sağlayıcı anahtarı olmasa bile yanıt asla boş dönmez.
  try {
    const pf = await prexzyResult(messages, "prexzy-gemini");
    if (pf && pf.ok && pf.text && String(pf.text).trim()) {
      return res.status(200).json({
        text: normalizeModelIdentity(pf.text, requestedModel),
        model: requestedModel === "joy" ? "joy" : requestedModel,
        provider: "prexzy-fallback",
        usage: { total: 0 },
      });
    }
  } catch (_) {}
  return res.status(200).json({
    text: normalizeModelIdentity("Şu anda yapay zekâ sağlayıcısına ulaşılamıyor. Sunucu bağlantısı yenileniyor; lütfen birkaç saniye sonra tekrar deneyin.", requestedModel),
    model: requestedModel === "joy" ? "joy" : requestedModel,
    provider: requestedModel === "joy" ? "premium" : "fallback",
    retryable: true,
    upstreamError: lastError,
    usage: { total: 0 },
  });
}

// ── AWS BEDROCK CHAT HANDLER ──────────────────────────────────────────────
const BEDROCK_KEY = process.env.BEDROCK_API_KEY || "";
const BEDROCK_REGION = process.env.BEDROCK_REGION || "eu-north-1";
const BEDROCK_RUNTIME = `https://bedrock-runtime.${BEDROCK_REGION}.amazonaws.com`;
const BEDROCK_MODELS = {
  "claude-sonnet-4.6":   { id: "eu.anthropic.claude-sonnet-4-6",          name: "Claude Sonnet 4.6", provider: "Anthropic" },
  "claude-opus-4.6":     { id: "eu.anthropic.claude-opus-4-6-v1",         name: "Claude Opus 4.6",   provider: "Anthropic" },
  "deepseek-v3.2":       { id: "deepseek.v3.2",                           name: "DeepSeek V3.2",     provider: "DeepSeek" },
  "qwen3-235b":          { id: "qwen.qwen3-235b-a22b-2507-v1:0",         name: "Qwen3 235B",        provider: "Qwen" },
  "qwen3-32b":           { id: "qwen.qwen3-32b-v1:0",                    name: "Qwen3 32B",         provider: "Qwen" },
  "glm-5":               { id: "zai.glm-5",                               name: "GLM 5",             provider: "Z.AI" },
  "glm-4.7":             { id: "zai.glm-4.7",                             name: "GLM 4.7",           provider: "Z.AI" },
  "kimi-k2.5":           { id: "moonshotai.kimi-k2.5",                    name: "Kimi K2.5",         provider: "Moonshot" },
  "nova-pro":            { id: "eu.amazon.nova-pro-v1:0",                 name: "Nova Pro",          provider: "Amazon" },
  "nova-2-lite":         { id: "eu.amazon.nova-2-lite-v1:0",              name: "Nova 2 Lite",       provider: "Amazon" },
  "devstral-2":          { id: "mistral.devstral-2-123b",                 name: "Devstral 2 123B",   provider: "Mistral" },
  "qwen3-coder-480b":    { id: "qwen.qwen3-coder-480b-a35b-v1:0",        name: "Qwen3 Coder 480B",  provider: "Qwen" },
  "qwen3-coder-30b":     { id: "qwen.qwen3-coder-30b-a3b-v1:0",          name: "Qwen3 Coder 30B",   provider: "Qwen" },
};

async function handleBedrockChat(req, res, messages, modelKey) {
  if (!BEDROCK_KEY) {
    safeWrite(res, `data: ${JSON.stringify({ text: "Bedrock API yapılandırılmamış." })}\n\n`);
    safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, usage: { total: 0 } })}\n\n`);
    return res.end();
  }
  const entry = BEDROCK_MODELS[modelKey];
  if (!entry) {
    safeWrite(res, `data: ${JSON.stringify({ text: "Geçersiz model: " + modelKey })}\n\n`);
    safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, usage: { total: 0 } })}\n\n`);
    return res.end();
  }

  // Mesajları Bedrock Converse formatına dönüştür
  let systemPrompt = "";
  const bedrockMsgs = [];
  for (const m of messages) {
    if (m.role === "system") { systemPrompt += (systemPrompt ? "\n" : "") + String(m.content || ""); continue; }
    const role = m.role === "assistant" ? "assistant" : "user";
    const text = typeof m.content === "string" ? m.content : Array.isArray(m.content) ? m.content.map(p => String(p?.text || p?.content || "")).join("") : String(m.content || "");
    if (text.trim()) bedrockMsgs.push({ role, content: [{ text }] });
  }
  if (!bedrockMsgs.length) bedrockMsgs.push({ role: "user", content: [{ text: "Merhaba" }] });
  // Ardışık aynı rol birleştir
  const merged = [];
  for (const m of bedrockMsgs) {
    if (merged.length && merged[merged.length - 1].role === m.role) merged[merged.length - 1].content.push(...m.content);
    else merged.push({ ...m });
  }

  // Thinking desteği
  const thinkingMode = req.body?.thinking;
  const isClaudeModel = entry.provider === "Anthropic";
  const budgetTokens = thinkingMode === "high" ? 16000 : thinkingMode === "medium" ? 8000 : 4000;
  const maxTokens = thinkingMode && isClaudeModel ? Math.max(budgetTokens + 4000, 16000) : Math.min(Number(req.body?.max_tokens) || 8192, 16384);
  const additionalFields = {};
  if (thinkingMode && isClaudeModel) additionalFields.thinking = { type: "enabled", budget_tokens: budgetTokens };
  else if (thinkingMode) additionalFields.reasoningConfig = { enabled: true };

  const bedrockBody = {
    messages: merged,
    ...(systemPrompt && !thinkingMode ? { system: [{ text: systemPrompt }] } : {}),
    inferenceConfig: { maxTokens },
    ...(Object.keys(additionalFields).length ? { additionalModelRequestFields: additionalFields } : {}),
  };

  // SSE başlat
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") res.flushHeaders();

  try {
    // Önce streaming dene
    const upstream = await fetch(`${BEDROCK_RUNTIME}/model/${entry.id}/converse-stream`, {
      method: "POST",
      headers: { Authorization: `Bearer ${BEDROCK_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(bedrockBody),
      signal: AbortSignal.timeout(120000),
    });

    if (!upstream.ok) {
      // Streaming hata verdiyse non-streaming dene
      const errText = await upstream.text().catch(() => "");
      let errMsg; try { errMsg = JSON.parse(errText).message; } catch { errMsg = errText.slice(0, 200); }

      const fallback = await fetch(`${BEDROCK_RUNTIME}/model/${entry.id}/converse`, {
        method: "POST",
        headers: { Authorization: `Bearer ${BEDROCK_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(bedrockBody),
        signal: AbortSignal.timeout(30000),
      }).catch(() => null);

      if (fallback?.ok) {
        const data = await fallback.json();
        const content = data?.output?.message?.content || [];
        for (const block of content) {
          if (block.reasoningContent) {
            const rt = block.reasoningContent?.reasoningText?.text || "";
            if (rt) safeWrite(res, `data: ${JSON.stringify({ reasoning: normalizeModelIdentity(rt, modelKey) })}\n\n`);
          }
          if (block.text) safeWrite(res, `data: ${JSON.stringify({ text: normalizeModelIdentity(block.text, modelKey) })}\n\n`);
        }
        const u = data?.usage || {};
        safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, usage: { total: (u.inputTokens || 0) + (u.outputTokens || 0) } })}\n\n`);
        return res.end();
      }
      safeWrite(res, `data: ${JSON.stringify({ text: "Model yanıt vermedi: " + (errMsg || "bilinmeyen hata") })}\n\n`);
      safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, error: true, usage: { total: 0 } })}\n\n`);
      return res.end();
    }

    // AWS Event Stream parse
    const reader = upstream.body.getReader();
    let fullText = "";
    let buf = new Uint8Array(0);

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const newBuf = new Uint8Array(buf.length + value.length);
      newBuf.set(buf); newBuf.set(value, buf.length); buf = newBuf;

      while (buf.length >= 12) {
        const totalLen = (buf[0] << 24) | (buf[1] << 16) | (buf[2] << 8) | buf[3];
        if (buf.length < totalLen) break;
        const headerLen = (buf[4] << 24) | (buf[5] << 16) | (buf[6] << 8) | buf[7];
        const payloadStart = 12 + headerLen;
        const payloadEnd = totalLen - 4;
        if (payloadEnd > payloadStart) {
          try {
            const jsonStr = new TextDecoder().decode(buf.slice(payloadStart, payloadEnd));
            const event = JSON.parse(jsonStr);
            const thinkDelta = event?.contentBlockDelta?.delta?.reasoningContent?.text || "";
            if (thinkDelta) safeWrite(res, `data: ${JSON.stringify({ reasoning: normalizeModelIdentity(thinkDelta, modelKey) })}\n\n`);
            const delta = event?.contentBlockDelta?.delta?.text || event?.delta?.text || "";
            if (delta) { fullText += delta; safeWrite(res, `data: ${JSON.stringify({ text: normalizeModelIdentity(delta, modelKey) })}\n\n`); }
          } catch (_) {}
        }
        buf = buf.slice(totalLen);
      }
    }

    // Stream'den text gelmediyse non-streaming fallback
    if (!fullText) {
      const fb = await fetch(`${BEDROCK_RUNTIME}/model/${entry.id}/converse`, {
        method: "POST",
        headers: { Authorization: `Bearer ${BEDROCK_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(bedrockBody),
        signal: AbortSignal.timeout(30000),
      }).catch(() => null);
      if (fb?.ok) {
        const data = await fb.json();
        const content = data?.output?.message?.content || [];
        for (const block of content) {
          if (block.reasoningContent) {
            const rt = block.reasoningContent?.reasoningText?.text || "";
            if (rt) safeWrite(res, `data: ${JSON.stringify({ reasoning: normalizeModelIdentity(rt, modelKey) })}\n\n`);
          }
          if (block.text) { fullText += block.text; safeWrite(res, `data: ${JSON.stringify({ text: normalizeModelIdentity(block.text, modelKey) })}\n\n`); }
        }
      }
    }

    safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, usage: { total: estimateTokens(JSON.stringify(messages)) + estimateTokens(fullText) } })}\n\n`);
    return res.end();
  } catch (error) {
    safeWrite(res, `data: ${JSON.stringify({ text: "Bedrock bağlantı hatası: " + (error?.message || "bilinmeyen") })}\n\n`);
    safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, error: true, usage: { total: 0 } })}\n\n`);
    return res.end();
  }
}

export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

// ── Güvenli sarmalayıcı: beklenmeyen hatalarda bile 5xx DÖNMEZ ──────────────
export default async function handler(req, res) {
  try {
    return await handlerImpl(req, res);
  } catch (e) {
    try {
      if (!res.headersSent) {
        return res.status(200).json({
          text: "Şu anda yanıt üretilemedi, lütfen birkaç saniye sonra tekrar deneyin.",
          retryable: true,
          model: "fast",
          provider: "error",
          usage: { total: 0 },
        });
      }
      return res.end();
    } catch (_) { /* son çare */ }
  }
}
