import { googleRoute } from "./_google.js";

const YOUTUBE_API = "https://www.googleapis.com/youtube/v3/search";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Only POST requests are supported." });
  }

  // Gmail/Drive bağlayıcısı aynı işlev üzerinden (Hobby plan işlev sınırı)
  if (typeof req.body?.route === "string" && req.body.route.startsWith("google-")) return googleRoute(req, res);

  const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
  if (!query) return res.status(400).json({ error: "A search query is required." });
  if (query.length > 300) return res.status(400).json({ error: "Search query is too long." });

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: "YouTube Data API v3 is not configured. Add YOUTUBE_API_KEY in Vercel Environment Variables."
    });
  }

  try {
    const params = new URLSearchParams({
      key: apiKey,
      part: "snippet",
      type: "video",
      maxResults: "6",
      q: query,
      safeSearch: "moderate",
      relevanceLanguage: "tr",
      regionCode: "TR",
      videoEmbeddable: "true",
    });
    const response = await fetch(`${YOUTUBE_API}?${params.toString()}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(9000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const reason = data?.error?.errors?.[0]?.reason || "";
      console.error("YouTube Data API v3 error:", response.status, reason || data?.error?.message || "unknown");
      if (response.status === 403 && /quota/i.test(reason)) {
        return res.status(429).json({ error: "YouTube API quota has been reached for now." });
      }
      return res.status(response.status === 429 ? 429 : 502).json({
        error: "YouTube could not return video results for this request."
      });
    }

    const videos = (Array.isArray(data?.items) ? data.items : [])
      .filter((item) => item?.id?.videoId && item?.snippet)
      .map((item) => {
        const snippet = item.snippet;
        const thumbnails = snippet.thumbnails || {};
        const thumbnail = thumbnails.high?.url || thumbnails.medium?.url || thumbnails.default?.url || "";
        return {
          videoId: item.id.videoId,
          title: String(snippet.title || "YouTube video").replace(/<[^>]*>/g, ""),
          description: String(snippet.description || "").replace(/<[^>]*>/g, "").slice(0, 320),
          channelTitle: String(snippet.channelTitle || "YouTube"),
          publishedAt: snippet.publishedAt || null,
          thumbnail,
          url: `https://www.youtube.com/watch?v=${encodeURIComponent(item.id.videoId)}`,
        };
      });

    return res.status(200).json({ videos });
  } catch (error) {
    console.error("YouTube Data API request failed:", error?.message || error);
    return res.status(504).json({ error: "YouTube video search timed out. Please try again." });
  }
}
