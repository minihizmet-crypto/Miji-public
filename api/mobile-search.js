// Mini AI mobil uygulaması için anahtarsız web araması (DuckDuckGo HTML sonuçları).
// Dönüş: { results: [{ title, url, snippet }] }. Engellenirse boş liste döner; uygulama aramasız devam eder.
const buckets = new Map();
const WINDOW = 60_000;
const LIMIT = 15;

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

const decode = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

export function parseResults(html) {
  const out = [];
  const anchor = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  const hits = [];
  let m;
  while ((m = anchor.exec(html))) hits.push({ href: m[1], title: m[2], start: m.index, end: anchor.lastIndex });
  for (let i = 0; i < hits.length && out.length < 8; i++) {
    const h = hits[i];
    const chunk = html.slice(h.end, i + 1 < hits.length ? hits[i + 1].start : html.length);
    const sn = chunk.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|div|td)>/);
    let url = h.href.replace(/&amp;/g, "&");
    const u = url.match(/[?&]uddg=([^&]+)/);
    if (u) url = decodeURIComponent(u[1]);
    if (url.startsWith("//")) url = "https:" + url;
    if (!/^https?:\/\//.test(url)) continue;
    out.push({ title: decode(h.title).slice(0, 160), url, snippet: decode(sn ? sn[1] : "").slice(0, 300) });
  }
  return out;
}

export default async function handler(req, res) {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  const set = (h) => Object.entries(h).forEach(([k, v]) => res.setHeader(k, v));
  set(cors);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Only POST is supported." });

  const ip = String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (!allowed(ip)) return res.status(429).json({ error: "Rate limit exceeded.", results: [] });

  const q = String(req.body?.q || "").trim().slice(0, 200);
  if (!q) return res.status(400).json({ error: "q is required.", results: [] });

  try {
    const r = await fetch("https://html.duckduckgo.com/html/", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36",
        Accept: "text/html",
      },
      body: `q=${encodeURIComponent(q)}&kl=tr-tr`,
      signal: AbortSignal.timeout(8000),
    });
    const html = await r.text();
    return res.status(200).json({ results: parseResults(html).slice(0, 6) });
  } catch (e) {
    return res.status(200).json({ results: [], error: e instanceof Error ? e.message : "search failed" });
  }
}
