// Mini AI — web "Resimler" sayfası için görsel üretimi (ImagineDraw AI).
//
//   GET /api/image?prompt=…&ratio=1:1&steps=8
//     → 200 image/*   (üretilen görsel, doğrudan bayt olarak)
//     → 4xx/5xx JSON  { error }
//
// Anahtar yalnızca sunucuda tutulur (Vercel ortam değişkeni IMAGINEDRAW_API_KEY); istemciye asla gitmez.
// Servis, en-boy oranını `dimensions` parametresiyle alır.

const ENDPOINT = "https://imaginedrawai.vercel.app/api/v1/images";
const MAX_PROMPT = 1200;
const TIMEOUT_MS = 55_000;
const RATIOS = new Set(["1:1", "1:2", "3:2", "3:4", "16:9", "9:16"]);

const buckets = new Map();
const WINDOW = 60_000;
const LIMIT = 20;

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

/** Yanıt JSON ise içinden ilk görsel adresini (http URL ya da data URI) bulur. */
function findImageRef(node, depth = 0) {
  if (depth > 5 || node == null) return null;
  if (typeof node === "string") {
    if (/^data:image\/[a-z+]+;base64,/i.test(node)) return node;
    if (/^https?:\/\//i.test(node)) return node;
    return null;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const f = findImageRef(item, depth + 1);
      if (f) return f;
    }
    return null;
  }
  if (typeof node === "object") {
    for (const k of ["images", "image", "url", "imageUrl", "image_url", "data", "output", "result"]) {
      if (k in node) {
        const f = findImageRef(node[k], depth + 1);
        if (f) return f;
      }
    }
    for (const v of Object.values(node)) {
      const f = findImageRef(v, depth + 1);
      if (f) return f;
    }
  }
  return null;
}

async function bytesFromRef(ref) {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/is.exec(ref);
  if (m) return { type: m[1], buf: Buffer.from(m[2], "base64") };
  const r = await fetch(ref, { headers: { Accept: "image/*" }, signal: AbortSignal.timeout(30_000) });
  const type = String(r.headers.get("content-type") || "");
  if (!r.ok || !type.startsWith("image/")) throw new Error(`Görsel indirilemedi (${r.status})`);
  return { type, buf: Buffer.from(await r.arrayBuffer()) };
}

import musicHandler from "./_music.js";

export default async function handler(req, res) {
  // POST → müzik üretimi (Vercel Hobby 12 işlev sınırı için aynı dosyada)
  if (req.method === "POST") return musicHandler(req, res);
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Yalnızca GET desteklenir." });
  }
  if (!allowed(clientIp(req))) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: "Çok fazla istek. Bir dakika sonra tekrar dene." });
  }

  const key = String(process.env.IMAGINEDRAW_API_KEY || "").trim();
  if (!key) return res.status(503).json({ error: "Görsel servisi henüz ayarlanmadı (IMAGINEDRAW_API_KEY eksik)." });

  const prompt = String(req.query?.prompt || "").trim().slice(0, MAX_PROMPT);
  if (!prompt) return res.status(400).json({ error: "Resmi tarif eden bir metin gerekli." });
  const ratio = RATIOS.has(String(req.query?.ratio)) ? String(req.query.ratio) : "1:1";
  const steps = Math.min(15, Math.max(1, Math.round(Number(req.query?.steps)) || 8));

  const url = `${ENDPOINT}?${new URLSearchParams({ apikey: key, prompt, dimensions: ratio, steps: String(steps), image: "1" }).toString()}`;

  let upstream;
  try {
    upstream = await fetch(url, { headers: { Accept: "image/*, application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    return res.status(504).json({ error: "Görsel servisi zamanında yanıt vermedi. Tekrar dene." });
  }

  const type = String(upstream.headers.get("content-type") || "");

  if (upstream.ok && type.startsWith("image/")) {
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader("Content-Type", type);
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.status(200).send(buf);
  }

  const raw = await upstream.text().catch(() => "");
  let json = null;
  try {
    json = JSON.parse(raw);
  } catch {
    /* JSON değil */
  }

  if (upstream.ok && json) {
    const ref = findImageRef(json);
    if (ref) {
      try {
        const { type: t, buf } = await bytesFromRef(ref);
        if (buf.length > 1000) {
          res.setHeader("Content-Type", t);
          res.setHeader("Cache-Control", "public, max-age=3600");
          return res.status(200).send(buf);
        }
      } catch (e) {
        return res.status(502).json({ error: "Görsel hazırlandı ama alınamadı. Tekrar dene." });
      }
    }
    return res.status(502).json({ error: "Görsel servisi beklenmedik bir yanıt verdi.", detail: raw.slice(0, 200) });
  }

  const upstreamMsg = String(json?.error || json?.message || "").slice(0, 160);
  if (upstream.status === 401) return res.status(502).json({ error: "Görsel servisi anahtarı reddedildi. Anahtarı kontrol etmek gerekiyor.", detail: upstreamMsg });
  if (upstream.status === 429) return res.status(429).json({ error: "Görsel servisi şu an yoğun veya günlük sınır doldu. Biraz sonra tekrar dene.", detail: upstreamMsg });
  if (upstream.status === 400) return res.status(400).json({ error: upstreamMsg || "İstek reddedildi." });
  return res.status(502).json({ error: "Şu an görsel üretilemedi. Biraz sonra tekrar dene.", detail: upstreamMsg || `HTTP ${upstream.status}` });
}
