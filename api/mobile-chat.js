import { hasImages, streamVision } from "./_mobile-vision.js";

// Mini AI mobil sohbet proxy (SSE). Vercel Hobby, commit yazarı takım üyesi değilse dağıtımı BLOCKED yapar; bu dosyayı değiştiren commit hesabın kimliğiyle atılmalı.
const buckets = new Map();
const WINDOW = 60_000;
const LIMIT = 20;
const MAX_BODY = 4 * 1024 * 1024; // görselli (ödev fotoğrafı) istekler için; Vercel gövde sınırı 4,5 MB
const MAX_TOKENS = 8192;

function clientIp(req) {
  return String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
}

function allowed(ip) {
  const now = Date.now();
  const old = buckets.get(ip);
  if (!old || now - old.started > WINDOW) {
    buckets.set(ip, { started: now, count: 1 });
    return true;
  }
  if (old.count >= LIMIT) return false;
  old.count += 1;
  return true;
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
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-cache, no-transform",
  };

  if (req.method === "OPTIONS") return res.status(204).set(cors).end();
  if (req.method !== "POST") return res.status(405).set(cors).json({ error: "Only POST is supported." });

  const ip = clientIp(req);
  if (!allowed(ip)) return res.status(429).set({ ...cors, "Retry-After": "60" }).json({ error: "Rate limit exceeded." });

  const contentLength = Number(req.headers?.["content-length"] || 0);
  if (contentLength > MAX_BODY) return res.status(413).set(cors).json({ error: "Request too large." });

  const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-40) : [];
  if (!messages.length) return res.status(400).set(cors).json({ error: "messages is required." });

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

  try {
    const call = (withMax) =>
      fetch("https://api.polargrid.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: "qwen-3.8-27b",
          messages,
          stream: true,
          ...(withMax ? { max_tokens: MAX_TOKENS } : {}),
        }),
      });

    // Uzun cevaplar yarıda kesilmesin diye max_tokens veriyoruz; sağlayıcı parametreyi reddederse onsuz tekrar dene.
    let upstream = await call(true);
    if ((upstream.status === 400 || upstream.status === 422) && upstream.body) {
      upstream = await call(false);
    }

    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text().catch(() => "");
      return res.status(upstream.status === 429 ? 429 : 502).set({ ...cors, "Content-Type": "application/json" }).json({
        upstreamStatus: upstream.status,
        error: "PolarGrid request failed.",
        detail: detail.slice(0, 500),
      });
    }

    res.writeHead(200, {
      ...cors,
      "Content-Type": "text/event-stream; charset=utf-8",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }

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
