import { googleRoute } from "./_google.js";

const YOUTUBE_API = "https://www.googleapis.com/youtube/v3/search";

// Invidious public instances - ücretsiz, API key gerektirmez
const INVIDIOUS_INSTANCES = [
  "https://invidious.privacydev.net",
  "https://yt.cdaut.de",
  "https://invidious.fdn.fr",
];

async function searchViaInvidious(query) {
  const q = encodeURIComponent(query);
  for (const instance of INVIDIOUS_INSTANCES) {
    try {
      const r = await fetch(`${instance}/api/v1/search?q=${q}&type=video&region=TR`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(7000),
      });
      if (!r.ok) continue;
      const items = await r.json();
      if (!Array.isArray(items) || !items.length) continue;
      return items.slice(0, 6).map((v) => ({
        videoId: v.videoId,
        title: String(v.title || "").replace(/<[^>]*>/g, ""),
        description: String(v.description || v.descriptionHtml || "").replace(/<[^>]*>/g, "").slice(0, 320),
        channelTitle: String(v.author || "YouTube"),
        publishedAt: v.published ? new Date(v.published * 1000).toISOString() : null,
        thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(v.videoId)}`,
        viewCount: v.viewCount || null,
      }));
    } catch (_) { /* sonraki instance */ }
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Only POST requests are supported." });
  }

  if (typeof req.body?.route === "string" && req.body.route.startsWith("google-")) return googleRoute(req, res);

  const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
  if (!query) return res.status(400).json({ error: "A search query is required." });
  if (query.length > 300) return res.status(400).json({ error: "Search query is too long." });

  const apiKey = process.env.YOUTUBE_API_KEY;

  // YouTube Data API v3 - resmi yol
  if (apiKey) {
    try {
      const params = new URLSearchParams({
        key: apiKey, part: "snippet", type: "video", maxResults: "6",
        q: query, safeSearch: "moderate", relevanceLanguage: "tr",
        regionCode: "TR", videoEmbeddable: "true",
      });
      const response = await fetch(`${YOUTUBE_API}?${params}`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(9000),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && Array.isArray(data?.items)) {
        const videos = data.items
          .filter((item) => item?.id?.videoId && item?.snippet)
          .map((item) => {
            const s = item.snippet;
            const th = s.thumbnails || {};
            return {
              videoId: item.id.videoId,
              title: String(s.title || "").replace(/<[^>]*>/g, ""),
              description: String(s.description || "").replace(/<[^>]*>/g, "").slice(0, 320),
              channelTitle: String(s.channelTitle || "YouTube"),
              publishedAt: s.publishedAt || null,
              thumbnail: th.high?.url || th.medium?.url || th.default?.url || "",
              url: `https://www.youtube.com/watch?v=${encodeURIComponent(item.id.videoId)}`,
            };
          });
        return res.status(200).json({ videos });
      }
    } catch (_) { /* Invidious fallback'e geç */ }
  }

  // Invidious fallback - API key olmadan çalışır
  try {
    const videos = await searchViaInvidious(query);
    if (videos && videos.length) return res.status(200).json({ videos, source: "invidious" });
  } catch (_) { /* devam */ }

  return res.status(503).json({ error: "YouTube video search is temporarily unavailable. Please try again." });
}
