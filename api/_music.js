// Mini AI — müzik üretimi (AceMusic / ACE-Step 1.5, OpenRouter uyumlu API).
//
//   POST /api/image  { style, lyrics, instrumental, duration, bpm, key, language }
//     → 200 application/x-ndjson   satırlar: {type:"status"} … {type:"done", audio:"data:audio/mpeg;base64,…", meta}
//                                  hata: {type:"error", error}
//
// Anahtar yalnızca sunucuda (Vercel ortam değişkeni ACEMUSIC_API_KEY); istemciye asla gitmez.
// Yanıt akış (stream) olarak yazılır: ses base64 olarak birkaç MB olabilir, 4,5 MB gövde sınırına takılmaz.

const ENDPOINT = "https://api.acemusic.ai/v1/chat/completions";
const hits = new Map();

function clientIp(req) {
  return String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
}
function allowed(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (arr.length >= 4) { hits.set(ip, arr); return false; }
  arr.push(now);
  hits.set(ip, arr);
  return true;
}
const clean = (v, max) => String(v == null ? "" : v).slice(0, max);
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };

export default async function musicHandler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Yalnızca POST desteklenir." });
  }
  if (!allowed(clientIp(req))) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: "Çok fazla istek. Bir dakika sonra tekrar dene." });
  }
  const key = String(process.env.ACEMUSIC_API_KEY || "").trim();
  if (!key) return res.status(503).json({ error: "Müzik servisi henüz ayarlanmadı (ACEMUSIC_API_KEY eksik)." });

  const b = typeof req.body === "string" ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : (req.body || {});
  const style = clean(b.style, 700).trim();
  const instrumental = b.instrumental === true;
  const lyrics = instrumental ? "[Instrumental]" : clean(b.lyrics, 3500).trim();
  if (!style && !lyrics) return res.status(400).json({ error: "Müziği tarif eden bir metin gerekli." });

  const duration = num(b.duration, 10, 180);
  const bpm = num(b.bpm, 40, 220);
  const audio_config = { format: "mp3", instrumental, vocal_language: clean(b.language, 8) || "en" };
  if (duration) audio_config.duration = duration;
  if (bpm) audio_config.bpm = Math.round(bpm);
  if (b.key) audio_config.key_scale = clean(b.key, 24);

  // Söz yoksa ve vokal isteniyorsa: AceMusic sözleri kendisi yazsın (sample_mode).
  const autoWrite = !instrumental && !lyrics;
  const payload = autoWrite
    ? { messages: [{ role: "user", content: style }], sample_mode: true, audio_config }
    : { messages: [{ role: "user", content: `<prompt>${style}</prompt>\n<lyrics>${lyrics}</lyrics>` }], audio_config };

  res.status(200);
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  const write = (o) => { try { res.write(JSON.stringify(o) + "\n"); } catch { /* istemci kapandı */ } };
  write({ type: "status", stage: "started" });
  const hb = setInterval(() => write({ type: "ping" }), 8000);
  let closed = false;
  req.on("close", () => { closed = true; });

  try {
    const r = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(280_000),
    });
    const text = await r.text();
    if (!r.ok) {
      let msg = `Müzik servisi hata verdi (${r.status}).`;
      try { const j = JSON.parse(text); msg = j?.error?.message || j?.error || j?.detail || msg; } catch { /* düz metin */ }
      write({ type: "error", error: String(msg).slice(0, 300) });
    } else {
      let j = {};
      try { j = JSON.parse(text); } catch { /* aşağıda yakalanır */ }
      const msg = j?.choices?.[0]?.message || {};
      const url = msg?.audio?.[0]?.audio_url?.url;
      if (typeof url === "string" && url.startsWith("data:audio")) {
        write({ type: "done", audio: url, meta: typeof msg.content === "string" ? msg.content.slice(0, 1500) : "" });
      } else {
        write({ type: "error", error: "Müzik servisi ses döndürmedi. Tekrar dene." });
      }
    }
  } catch (e) {
    write({ type: "error", error: closed ? "İptal edildi." : "Müzik servisi zamanında yanıt vermedi. Tekrar dene." });
  } finally {
    clearInterval(hb);
    try { res.end(); } catch { /* kapalı */ }
  }
}
