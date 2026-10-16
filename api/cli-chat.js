// Mini AI CLI görsel analiz ucu: { model?, messages } -> { text }
// Büyük (base64) görselleri kabul eder; anahtar yalnızca sunucuda.
export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

const hits = new Map();
function allowed(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (arr.length >= 10) return false;
  arr.push(now);
  hits.set(ip, arr);
  return true;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Yalnızca POST." });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (!allowed(ip)) return res.status(429).json({ error: "Çok fazla istek. Biraz sonra tekrar dene." });

  const keys = (process.env.NVIDIA_API_KEY || "").split(",").map((k) => k.trim()).filter(Boolean);
  if (!keys.length) return res.status(503).json({ error: "Görsel analiz servisi yapılandırılmamış." });

  const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-4) : [];
  if (!messages.length) return res.status(400).json({ error: "messages gerekli." });
  const model = "meta/llama-3.2-11b-vision-instruct";

  for (const key of keys) {
    try {
      const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages, max_tokens: 1024, temperature: 0.4 }),
        signal: AbortSignal.timeout(50000),
      });
      if (!r.ok) continue;
      const d = await r.json();
      const text = d?.choices?.[0]?.message?.content;
      if (typeof text === "string" && text.trim()) return res.status(200).json({ text, model });
    } catch {}
  }
  return res.status(502).json({ error: "Görsel analiz şu an yapılamadı." });
}
