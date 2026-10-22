const WINDOW_MS = 60_000;
const LIMIT = 20;
const buckets = new Map();

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return json(res, 405, { error: "Yalnızca GET isteği destekleniyor." });
  }

  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return json(res, 503, { error: "YouTube entegrasyonu henüz yapılandırılmamış." });

  const forwarded = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : String(forwarded || "unknown").split(",")[0]).trim();
  const now = Date.now();
  const bucket = buckets.get(ip);
  if (!bucket || now - bucket.start >= WINDOW_MS) buckets.set(ip, { start: now, count: 1 });
  else if (bucket.count >= LIMIT) return json(res, 429, { error: "Çok fazla arama yapıldı. Bir dakika sonra tekrar dene." });
  else bucket.count += 1;

  const q = String(req.query?.q || "").trim().slice(0, 180);
  const type = ["video", "channel", "playlist"].includes(String(req.query?.type)) ? String(req.query.type) : "video";
  const maxResults = Math.min(10, Math.max(1, Number.parseInt(String(req.query?.maxResults || "8"), 10) || 8));
  if (q.length < 2) return json(res, 400, { error: "En az 2 karakterlik bir arama yaz." });

  try {
    const params = new URLSearchParams({
      part: "snippet",
      q,
      type,
      maxResults: String(maxResults),
      safeSearch: "moderate",
    });
    const response = await fetch("https://www.googleapis.com/youtube/v3/search?" + params.toString(), {
      headers: { "x-goog-api-key": key, Accept: "application/json" },
    });
    const payload = await response.json();
    if (!response.ok) {
      const reason = payload?.error?.errors?.[0]?.reason;
      const message = reason === "quotaExceeded"
        ? "YouTube günlük API kotası dolmuş."
        : reason === "keyInvalid" || reason === "accessNotConfigured"
          ? "YouTube API anahtarı geçersiz veya YouTube Data API v3 etkin değil."
          : "YouTube araması şu anda başarısız oldu.";
      return json(res, response.status === 403 ? 502 : response.status, { error: message });
    }

    const items = (payload.items || []).map((item) => {
      const id = item.id?.videoId || item.id?.channelId || item.id?.playlistId;
      const snippet = item.snippet || {};
      return {
        id,
        kind: type,
        title: snippet.title || "",
        description: snippet.description || "",
        channelTitle: snippet.channelTitle || "",
        publishedAt: snippet.publishedAt || null,
        thumbnail: snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url || null,
        url: type === "video"
          ? `https://www.youtube.com/watch?v=${encodeURIComponent(id || "")}`
          : type === "channel"
            ? `https://www.youtube.com/channel/${encodeURIComponent(id || "")}`
            : `https://www.youtube.com/playlist?list=${encodeURIComponent(id || "")}`,
      };
    }).filter((item) => item.id);
    return json(res, 200, { items, nextPageToken: payload.nextPageToken || null, totalResults: payload.pageInfo?.totalResults || items.length });
  } catch {
    return json(res, 502, { error: "YouTube servisine bağlanılamadı. Biraz sonra tekrar dene." });
  }
}
