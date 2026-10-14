// Mini AI — görsel üretimi: STABLE HORDE (AI Horde), asenkron kuyruk.
//
// Neden asenkron: Stable Horde işleri kuyruğa girer (saniyeler değil dakikalar sürebilir).
// Vercel Hobby'nin 60 sn fonksiyon sınırına takılmamak için iki adımlı çalışır:
//
//   POST /api/mobile-image  { prompt, width?, height? }
//        → { provider:"stablehorde", jobId, queue, waitTime, fallbackUrl }
//        → { provider:"pollinations", url }            (Horde kurulamazsa: yedek)
//
//   GET  /api/mobile-image?id=<jobId>
//        → { done:false, queue, waitTime, processing, isPossible }
//        → { done:true,  image:"data:image/webp;base64,…", model, seed }
//        → { done:true,  error:"…" } / { done:true, provider:"pollinations", url }  (yedek)
//
// Anahtar yalnızca sunucuda (STABLEHORDE_API_KEY); istemciye asla gitmez.

const HORDE = "https://stablehorde.net/api/v2";
const AGENT = "MiniAI:1.0:minihizmet@gmail.com";
// Sıra önemli: hızlı/uygun modeller önce. Bilinmeyen adlar Horde tarafından atlanır.
const MODELS = ["Qwen-Image_fp8", "SDXL 1.0", "Flux.1-Schnell fp8 (Compact)"];
const MAX_PROMPT = 1200;

const buckets = new Map();
const WINDOW = 60_000;
const LIMIT = 30;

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

function cors(res) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cache-Control": "no-cache, no-transform",
  };
}

const key = () => String(process.env.STABLEHORDE_API_KEY || "").trim();

/** Yedek sağlayıcı: anahtarsız, anında URL üretir (kuyruk yok). */
function pollinationsUrl(prompt, width, height) {
  const seed = Math.floor(Math.random() * 1_000_000);
  const p = encodeURIComponent(String(prompt).trim().slice(0, MAX_PROMPT) || "a beautiful landscape");
  return `https://image.pollinations.ai/prompt/${p}?model=flux&nologo=true&enhance=false&width=${width}&height=${height}&seed=${seed}`;
}

function hordeHeaders() {
  return { apikey: key() || "0000000000", "Client-Agent": AGENT, "Content-Type": "application/json" };
}

async function createJob(prompt, width, height) {
  const body = {
    prompt,
    params: { n: 1, width, height, steps: 25, cfg_scale: 6 },
    models: MODELS,
    r2: true,
    slow_workers: true,
    allow_downgrade: true,
  };
  const r = await fetch(`${HORDE}/generate/async`, {
    method: "POST",
    headers: hordeHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.id) return { error: String(j?.message || j?.error || `Horde ${r.status}`) };
  return { id: String(j.id), kudos: j.kudos };
}

export default async function handler(req, res) {
  if (typeof res.set !== "function") {
    res.set = (headers) => {
      for (const [k, v] of Object.entries(headers || {})) res.setHeader(k, v);
      return res;
    };
  }
  const c = cors(res);
  if (req.method === "OPTIONS") return res.status(204).set(c).end();

  const ip = clientIp(req);
  if (!allowed(ip)) return res.status(429).set({ ...c, "Retry-After": "60" }).json({ error: "Çok fazla istek. Bir dakika sonra tekrar dene." });

  // ── 1) İş oluştur ────────────────────────────────────────────────────────
  if (req.method === "POST") {
    const prompt = String(req.body?.prompt || "").trim().slice(0, MAX_PROMPT);
    if (!prompt) return res.status(400).set(c).json({ error: "prompt gerekli." });
    const width = Math.min(1536, Math.max(256, Number(req.body?.width) || 768));
    const height = Math.min(1536, Math.max(256, Number(req.body?.height) || 768));

    const fallbackUrl = pollinationsUrl(prompt, width, height);

    if (!key()) {
      return res.status(200).set(c).json({ provider: "pollinations", url: fallbackUrl, note: "STABLEHORDE_API_KEY tanımlı değil." });
    }
    try {
      const job = await createJob(prompt, width, height);
      if (job.error) {
        return res.status(200).set(c).json({ provider: "pollinations", url: fallbackUrl, note: `Stable Horde: ${job.error}` });
      }
      return res.status(200).set(c).json({ provider: "stablehorde", jobId: job.id, width, height, fallbackUrl });
    } catch (e) {
      return res.status(200).set(c).json({ provider: "pollinations", url: fallbackUrl, note: `Stable Horde ulaşılamadı: ${e?.message || e}` });
    }
  }

  // ── 2) Durum sorgula ─────────────────────────────────────────────────────
  if (req.method === "GET") {
    const id = String(req.query?.id || "").trim();
    const prompt = String(req.query?.prompt || "").trim().slice(0, MAX_PROMPT);
    const width = Math.min(1536, Math.max(256, Number(req.query?.width) || 768));
    const height = Math.min(1536, Math.max(256, Number(req.query?.height) || 768));
    if (!id) return res.status(400).set(c).json({ error: "id gerekli." });
    const fallbackUrl = pollinationsUrl(prompt || "a beautiful landscape", width, height);

    try {
      const check = await (await fetch(`${HORDE}/generate/check/${id}`, { headers: hordeHeaders(), signal: AbortSignal.timeout(15_000) })).json();
      if (check?.faulted) {
        return res.status(200).set(c).json({ done: true, provider: "pollinations", url: fallbackUrl, note: "Stable Horde işi başarısız oldu." });
      }
      if (check?.is_possible === false) {
        return res.status(200).set(c).json({ done: true, provider: "pollinations", url: fallbackUrl, note: "Stable Horde şu an bu isteği karşılayamıyor." });
      }
      if (!check?.done) {
        return res.status(200).set(c).json({
          done: false,
          queue: Number(check?.queue_position ?? 0),
          waitTime: Number(check?.wait_time ?? 0),
          processing: Number(check?.processing ?? 0),
          isPossible: check?.is_possible !== false,
        });
      }
      const st = await (await fetch(`${HORDE}/generate/status/${id}`, { headers: hordeHeaders(), signal: AbortSignal.timeout(20_000) })).json();
      const g = Array.isArray(st?.generations) ? st.generations[0] : null;
      if (!g) {
        return res.status(200).set(c).json({ done: true, provider: "pollinations", url: fallbackUrl, note: "Stable Horde görsel döndürmedi." });
      }
      if (g.img) {
        // Horde base64 (webp/png) döndürür; istemci data URL olarak gösterir.
        return res.status(200).set(c).json({
          done: true,
          image: `data:image/webp;base64,${g.img}`,
          model: g.model,
          seed: g.seed,
          kudos: st.kudos,
        });
      }
      if (g.url) return res.status(200).set(c).json({ done: true, url: g.url, model: g.model, seed: g.seed });
      return res.status(200).set(c).json({ done: true, provider: "pollinations", url: fallbackUrl, note: "Stable Horde çıktısı okunamadı." });
    } catch (e) {
      return res.status(200).set(c).json({ done: true, provider: "pollinations", url: fallbackUrl, note: `Durum sorgusu başarısız: ${e?.message || e}` });
    }
  }

  return res.status(405).set(c).json({ error: "Yalnızca GET/POST desteklenir." });
}
