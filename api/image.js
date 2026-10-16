// Mini AI — web "Resimler" sayfası için görsel üretimi (Pollinations).
//
//   GET /api/image?prompt=…&width=1024&height=1024&seed=123
//     → 200 image/*   (üretilen görsel, doğrudan bayt olarak)
//     → 4xx/5xx JSON  { error, tried:[…] }
//
// Pollinations'ın iki adresini sırayla dener: eski (anahtarsız) uç ve yeni gen.pollinations.ai.
// POLLINATIONS_API_KEY tanımlıysa (Vercel ortam değişkeni) yeni uca Bearer olarak eklenir;
// anahtar yalnızca sunucuda kalır, istemciye gitmez.

const MAX_PROMPT = 1200;
const TIMEOUT_MS = 45_000;

const buckets = new Map();
const WINDOW = 60_000;
const LIMIT = 12;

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

const clamp = (n, lo, hi, d) => {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return d;
  return Math.min(hi, Math.max(lo, v));
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Yalnızca GET desteklenir." });
  }
  if (!allowed(clientIp(req))) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: "Çok fazla istek. Bir dakika sonra tekrar dene." });
  }

  const prompt = String(req.query?.prompt || "").trim().slice(0, MAX_PROMPT);
  if (!prompt) return res.status(400).json({ error: "Resmi tarif eden bir metin gerekli." });
  // 16'nın katı: bazı modeller yalnızca bunu kabul eder.
  const width = Math.round(clamp(req.query?.width, 256, 1536, 1024) / 16) * 16;
  const height = Math.round(clamp(req.query?.height, 256, 1536, 1024) / 16) * 16;
  const seed = clamp(req.query?.seed, 0, 2_000_000_000, Math.floor(Math.random() * 1_000_000));

  const enc = encodeURIComponent(prompt);
  const apiKey = String(process.env.POLLINATIONS_API_KEY || "").trim();
  const common = `width=${width}&height=${height}&seed=${seed}&nologo=true`;

  const legacy = {
    name: "image.pollinations.ai",
    url: `https://image.pollinations.ai/prompt/${enc}?model=flux&${common}`,
    headers: {},
  };
  const modern = {
    name: "gen.pollinations.ai",
    url: `https://gen.pollinations.ai/image/${enc}?model=flux&${common}`,
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
  };
  const chain = apiKey ? [modern, legacy] : [legacy, modern];

  const tried = [];
  for (const target of chain) {
    try {
      const r = await fetch(target.url, {
        headers: { Accept: "image/*", "User-Agent": "MiniAI/1.0", ...target.headers },
        redirect: "follow",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const type = String(r.headers.get("content-type") || "");
      if (r.ok && type.startsWith("image/")) {
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 1000) {
          res.setHeader("Content-Type", type);
          res.setHeader("Cache-Control", "public, max-age=3600");
          res.setHeader("X-Image-Provider", target.name);
          return res.status(200).send(buf);
        }
      }
      let detail = "";
      if (!r.ok || !type.startsWith("image/")) {
        const text = await r.text().catch(() => "");
        detail = text.slice(0, 160).replace(/\s+/g, " ");
      }
      tried.push({ provider: target.name, status: r.status, detail });
    } catch (e) {
      tried.push({ provider: target.name, status: 0, detail: String(e?.message || e) });
    }
  }

  const needsKey = tried.some((t) => t.status === 401 || t.status === 402 || t.status === 403);
  return res.status(502).json({
    error: needsKey
      ? "Pollinations bu isteği anahtarsız kabul etmedi. Vercel'de POLLINATIONS_API_KEY ekleyince çalışır."
      : "Şu an görsel üretilemedi. Biraz sonra tekrar dene.",
    tried,
  });
}
