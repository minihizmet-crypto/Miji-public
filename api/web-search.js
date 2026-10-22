const MODEL = "gemini-2.5-flash";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Only POST requests are supported." });
  }

  const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
  if (!query) return res.status(400).json({ error: "A search query is required." });
  if (query.length > 1200) return res.status(400).json({ error: "Search query is too long." });

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: "Web research is not configured yet. Add GEMINI_API_KEY in Vercel Environment Variables."
    });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [{
              text: `Araştırma sorusu: ${query}\n\nGoogle Search ile güncel ve güvenilir kaynakları araştır. Türkçe, doğrudan ve kanıta dayalı bir özet yaz. Güncel bilgileri tahmin etme; kaynaklar desteklemiyorsa bunu açıkça belirt.`
            }]
          }],
          tools: [{ google_search: {} }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 1800
          }
        }),
        signal: AbortSignal.timeout(25000)
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data?.error?.message || "Google Search research failed.";
      console.error("Gemini web search API error:", response.status, message);
      return res.status(response.status === 429 ? 429 : 502).json({
        error: response.status === 429
          ? "Web research is temporarily rate-limited. Please try again shortly."
          : "The live research service returned an error."
      });
    }

    const candidate = data?.candidates?.[0];
    const text = (candidate?.content?.parts || [])
      .map((part) => typeof part?.text === "string" ? part.text : "")
      .filter(Boolean)
      .join("\n")
      .trim();

    const chunks = candidate?.groundingMetadata?.groundingChunks || [];
    const seen = new Set();
    const sources = chunks
      .map((chunk) => chunk?.web)
      .filter((web) => web && typeof web.uri === "string" && /^https?:\/\//i.test(web.uri))
      .filter((web) => {
        if (seen.has(web.uri)) return false;
        seen.add(web.uri);
        return true;
      })
      .slice(0, 8)
      .map((web) => {
        let source = "Web kaynağı";
        try { source = new URL(web.uri).hostname.replace(/^www\./, ""); } catch (_) {}
        return {
          title: typeof web.title === "string" && web.title.trim() ? web.title.trim() : source,
          url: web.uri,
          source,
          snippet: ""
        };
      });

    if (!text) {
      return res.status(502).json({ error: "The research service returned an empty answer." });
    }

    return res.status(200).json({ text, sources });
  } catch (error) {
    console.error("Gemini web search request failed:", error?.message || error);
    return res.status(504).json({ error: "Live research timed out. Please try again." });
  }
}
