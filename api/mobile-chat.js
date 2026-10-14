import { hasImages, streamVision, trimImages } from "./_mobile-vision.js";
import { createHash } from "node:crypto";
import { maskObject } from "./_mask.js";

// Mini AI mobil sohbet proxy (SSE). Vercel Hobby, commit yazarı takım üyesi değilse dağıtımı BLOCKED yapar; bu dosyayı değiştiren commit hesabın kimliğiyle atılmalı.
const buckets = new Map();
const WINDOW = 60_000;
const LIMIT = 20;
const MAX_BODY = 4 * 1024 * 1024; // görselli (ödev fotoğrafı) istekler için; Vercel gövde sınırı 4,5 MB
const MAX_TOKENS = 8192;

// İstemcinin model adını sağlayıcı modeline çevir. PolarGrid'de test edilmiş tek model
// Mobilde yalnızca Hızlı ve Joy modları vardır; ikisi de çalışan sağlayıcı modeline yönlenir.
const MODEL_MAP = { fast: "qwen-3.8-27b", joy: "qwen-3.8-27b" };

function clientIp(req) {
  return String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
}

function localAllowed(ip) {
  const now = Date.now();
  const old = buckets.get(ip);
  if (!old || now - old.started > WINDOW) buckets.set(ip, { started: now, count: 1 });
  else {
    if (old.count >= LIMIT) return false;
    old.count += 1;
  }
  if (buckets.size > 5000) {
    for (const [key, value] of buckets) if (now - value.started > WINDOW) buckets.delete(key);
  }
  return true;
}

// Redis makes limits shared across serverless instances when configured; local fallback remains bounded.
async function allowed(ip) {
  const redisUrl = String(process.env.UPSTASH_REDIS_REST_URL || "").replace(/\/$/, "");
  const redisToken = String(process.env.UPSTASH_REDIS_REST_TOKEN || "");
  if (redisUrl && redisToken) {
    try {
      const key = createHash("sha256").update(ip).digest("hex");
      const script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]); end; return n";
      const response = await fetch(redisUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${redisToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(["EVAL", script, "1", `mini:mobile-rate:${key}`, String(WINDOW)]),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && Number.isFinite(Number(data.result))) return Number(data.result) <= LIMIT;
      console.warn("[mobile-chat] shared rate limiter failed; using local limiter.");
    } catch {
      console.warn("[mobile-chat] shared rate limiter unavailable; using local limiter.");
    }
  }
  return localAllowed(ip);
}

function normalizeMessages(input) {
  if (!Array.isArray(input)) return null;
  const normalized = [];
  let totalText = 0;
  for (const message of input.slice(-40)) {
    if (!message || typeof message !== "object" || !["system", "user", "assistant"].includes(message.role)) return null;
    if (typeof message.content === "string") {
      if (message.content.length > 40000) return null;
      totalText += message.content.length;
      normalized.push({ role: message.role, content: message.content });
      continue;
    }
    if (!Array.isArray(message.content)) return null;
    const parts = [];
    for (const part of message.content) {
      if (part?.type === "text" && typeof part.text === "string") {
        if (part.text.length > 40000) return null;
        totalText += part.text.length;
        parts.push({ type: "text", text: part.text });
      } else if (part?.type === "image_url" && typeof part.image_url?.url === "string") {
        const url = part.image_url.url;
        if (!/^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(url)) return null;
        parts.push({ type: "image_url", image_url: { url } });
      } else {
        return null;
      }
    }
    normalized.push({ role: message.role, content: parts });
  }
  if (totalText > 120000) return null;
  return trimImages(normalized);
}

function getKey() {
  // Web sohbetiyle (api/chat.js) aynı anahtar kaynağı: POLARGRID_API_KEY
  return String(process.env.POLARGRID_API_KEY || "").trim();
}

export default async function handler(req, res) {
  // Vercel'in res nesnesinde Express'in res.set() fonksiyonu yok; hata yollarının çökmemesi için ekle.
  if (typeof res.set !== "function") {
    res.set = (headers) => {
      for (const [k, v] of Object.entries(headers || {})) res.setHeader(k, v);
      return res;
    };
  }
  const origin = String(req.headers?.origin || "");
  const allowedOrigins = new Set([
    "https://miniai-eta.vercel.app",
    "capacitor://localhost",
    "ionic://localhost",
    "http://localhost",
    "https://localhost",
  ]);
  const cors = {
    "Access-Control-Allow-Origin": origin || "https://miniai-eta.vercel.app",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-cache, no-transform",
    Vary: "Origin",
  };
  if (origin && !allowedOrigins.has(origin)) {
    return res.status(403).set({ ...cors, "Access-Control-Allow-Origin": "https://miniai-eta.vercel.app" }).json({ error: "Origin not allowed." });
  }

  if (req.method === "OPTIONS") return res.status(204).set(cors).end();
  if (req.method !== "POST") return res.status(405).set(cors).json({ error: "Only POST is supported." });

  const ip = clientIp(req);
  if (!(await allowed(ip))) return res.status(429).set({ ...cors, "Retry-After": "60" }).json({ error: "Rate limit exceeded." });

  const contentLength = Number(req.headers?.["content-length"] || 0);
  if (contentLength > MAX_BODY) return res.status(413).set(cors).json({ error: "Request too large." });
  if (!String(req.headers?.["content-type"] || "").toLowerCase().includes("application/json")) {
    return res.status(415).set(cors).json({ error: "Content-Type must be application/json." });
  }
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).set(cors).json({ error: "A JSON object is required." });
  }
  const requestedModel = String(req.body.model || "fast").trim().toLowerCase();
  if (requestedModel === "pro") return res.status(400).set(cors).json({ error: "Bu sürümde Pro modu bulunmuyor. Hızlı veya Joy modunu kullan." });
  if (requestedModel && !Object.hasOwn(MODEL_MAP, requestedModel)) {
    return res.status(400).set(cors).json({ error: "Unsupported model mode." });
  }
  const messages = normalizeMessages(req.body.messages);
  if (!messages || !messages.length) return res.status(400).set(cors).json({ error: "Geçerli messages dizisi gerekli." });

  // Görselli istek (ödev fotoğrafı vb.): görsel okuyabilen modele git (Gemini → NVIDIA vision).
  // Başlıklar hemen gönderilir ve 8 sn'de bir ": ping" yazılır: model uzun düşünürken bağlantı sessiz kalıp kopmasın/donmuş görünmesin.
  if (hasImages(messages)) {
    res.writeHead(200, { ...cors, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.write(": baslandi\n\n");
    const ping = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        /* bağlantı kapandı */
      }
    }, 8000);
    let ok = false;
    try {
      ok = await streamVision(messages, (chunk) => res.write(chunk));
    } catch {
      ok = false;
    } finally {
      clearInterval(ping);
    }
    if (!ok) {
      const msg = "\n\nGörsel okuyan model şu an yanıt vermedi, birkaç saniye sonra tekrar dene.";
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: msg } }] })}\n\ndata: [DONE]\n\n`);
    }
    return res.end();
  }

  const key = getKey();
  if (!key) return res.status(500).set(cors).json({ error: "PolarGrid server key is not configured." });

  const upstreamModel = MODEL_MAP[requestedModel] || "qwen-3.8-27b";

  const makeCall = (withMax) => fetch("https://api.polargrid.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model: upstreamModel,
            messages,
            stream: true,
            ...(withMax ? { max_tokens: MAX_TOKENS } : {}),
          }),
        });

  let upstream = null;
  let lastDetail = "";
  try {
    upstream = await makeCall(true);
    if ((upstream.status === 400 || upstream.status === 422) && upstream.body) {
      await upstream.body.cancel().catch(() => {});
      upstream = await makeCall(false);
    }
    if (!upstream.ok || !upstream.body) {
      lastDetail = await upstream.text().catch(() => "");
      upstream = null;
    }
  } catch (error) {
    lastDetail = error instanceof Error ? error.message : "Provider connection failed.";
    upstream = null;
  }

  if (!upstream) {
    console.warn("[mobile-chat] upstream request failed:", lastDetail.slice(0, 300));
    return res.status(502).set({ ...cors, "Content-Type": "application/json" }).json({
      error: "Upstream request failed.",
      retryable: true,
    });
  }

  try {
    res.writeHead(200, {
      ...cors,
      "Content-Type": "text/event-stream; charset=utf-8",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const reader = upstream.body.getReader();

    // Akış satır satır işlenir:
    //  (1) Sağlayıcının `model` alanı "Mini" ile maskelenir (model kimliği asla istemciye sızmaz).
    //  (2) `usage` alanı geçerse istemciye ayrı bir `usage` olayı olarak iletilir
    //      (günlük token kotası istemcide bu değerle düşülür).
    //  (3) Diğer tüm satırlar (boş satırlar, `[DONE]`, yorumlar) aynen geçirilir.
    const decoder = new TextDecoder();
    let tail = "";

    const emitLine = (line, hadNewline) => {
      let out = line;
      const trimmed = line.trim();
      if (trimmed.startsWith("data:")) {
        const payload = trimmed.slice(5).trim();
        if (payload && payload !== "[DONE]") {
          try {
            const j = JSON.parse(payload);
            if (j && typeof j === "object") {
              maskObject(j);
              // OpenAI biçiminde usage genelde son parçada üst düzeyde gelir; bazı sağlayıcılar
              // choices[0].usage içine koyar. İkisini de tara.
              const u = (j.usage && typeof j.usage === "object" ? j.usage : null) || (j.choices?.[0]?.usage && typeof j.choices[0].usage === "object" ? j.choices[0].usage : null);
              if (u) {
                res.write(`data: {"usage":${JSON.stringify(u)}}\n\n`);
              }
              out = "data: " + JSON.stringify(j);
            }
          } catch {
            /* JSON değil: normal akış, dokunma */
          }
        }
      }
      res.write(out + (hadNewline ? "\n" : ""));
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      tail += decoder.decode(Buffer.from(value), { stream: true });
      let nl;
      while ((nl = tail.indexOf("\n")) >= 0) {
        emitLine(tail.slice(0, nl), true);
        tail = tail.slice(nl + 1);
      }
    }
    if (tail) emitLine(tail, false);

    res.end();
  } catch (error) {
    if (!res.headersSent) {
      return res.status(502).set({ ...cors, "Content-Type": "application/json" }).json({
        error: error instanceof Error ? error.message : "Upstream connection failed.",
      });
    }
    res.end();
  }
}
