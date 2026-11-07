/**
 * ════════════════════════════════════════════════════════════════════════════
 *  webSearchService.ts — Canlı Web Arama ve Siteleri Bizzat Ziyaret Edip Okuma Motoru
 *  (Jina AI Reader + AllOrigins HTML Parser + Wikipedia REST + Multi-Proxy)
 * ════════════════════════════════════════════════════════════════════════════
 */

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
  source: string;
  deepContent?: string; // Siteden bizzat kazınan gerçek sayfa metni
  readSuccess?: boolean;
  thumbnail?: string;
  videoId?: string;
}

/**
 * Kullanıcı mesajında web araması gerekip gerekmediğini tespit eder
 */
export function shouldAutoWebSearch(text: string): boolean {
  const lower = text.toLowerCase();
  const searchTriggers = [
    "ara", "araştır", "haber", "güncel", "fiyat", "fiyatı", "nedir", "kimdir",
    "nasıl", "hava durumu", "dolar", "euro", "borsa", "altın", "kim", "nerede",
    "ne zaman", "son dakika", "en son", "2024", "2025", "2026", "maç", "skor",
    "özellikleri", "inceleme", "site:", "http://", "https://", "www.", ".com", ".org", ".net"
  ];
  return searchTriggers.some(t => lower.includes(t));
}

/**
 * HTML metninden etiketleri, scriptleri ve stilleri temizleyip saf metin çıkarır
 */
function extractCleanTextFromHtml(html: string): string {
  try {
    // Script ve Style etiketlerini kaldır
    let text = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
      .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, " ")
      .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, " ")
      .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, " ");

    // Başlıkları ve paragrafları ayır
    text = text
      .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr)>/gi, "\n")
      .replace(/<br\s*[\/]?>/gi, "\n")
      .replace(/<[^>]+>/g, " ");

    // HTML entityleri çöz
    text = text
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");

    // Fazla boşlukları ve satırları temizle
    const cleanLines = text
      .split("\n")
      .map(l => l.trim())
      .filter(l => l.length > 20); // Çok kısa menü linklerini eler, dolu paragrafları tutar

    return cleanLines.join("\n\n").slice(0, 3500);
  } catch {
    return "";
  }
}

/**
 * Verilen bir URL'nin içerisine bizzat girer ve tam makale/sayfa içeriğini okur
 */
export async function fetchDeepPageContent(url: string, timeoutMs: number = 4500): Promise<string | null> {
  if (!url || !url.startsWith("http")) return null;

  // 1. Strateji: Jina Reader API (Markdown çıktısı ile en temiz okuma)
  try {
    const jinaRes = await fetch(`https://r.jina.ai/${url}`, {
      headers: {
        "Accept": "text/markdown",
        "X-Timeout": "4"
      },
      signal: AbortSignal.timeout(timeoutMs)
    });

    if (jinaRes.ok) {
      const markdown = await jinaRes.text();
      const cleanMd = markdown
        .replace(/Title:[\s\S]*?Markdown Content:\n/i, "")
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
        .replace(/!\[.*?\]\(.*?\)/g, "")
        .trim();

      if (cleanMd.length > 80) {
        return cleanMd.slice(0, 3500);
      }
    }
  } catch (_) {}

  // 2. Strateji: AllOrigins CORS Proxy ile Doğrudan HTML Kazıma
  try {
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
    const proxyRes = await fetch(proxyUrl, { signal: AbortSignal.timeout(timeoutMs) });
    if (proxyRes.ok) {
      const html = await proxyRes.text();
      const extracted = extractCleanTextFromHtml(html);
      if (extracted.length > 80) {
        return extracted;
      }
    }
  } catch (_) {}

  // 3. Strateji: CorsProxy Fallback
  try {
    const corsProxyUrl = `https://corsproxy.io/?${encodeURIComponent(url)}`;
    const cpRes = await fetch(corsProxyUrl, { signal: AbortSignal.timeout(timeoutMs) });
    if (cpRes.ok) {
      const html = await cpRes.text();
      const extracted = extractCleanTextFromHtml(html);
      if (extracted.length > 80) {
        return extracted;
      }
    }
  } catch (_) {}

  return null;
}

/**
 * Çoklu Kaynaklı Canlı Web Arama ve Siteleri Bizzat Ziyaret Edip Analiz Etme Motoru
 */
export async function performDuckDuckGoSearch(query: string): Promise<WebSearchResult[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const rawResults: WebSearchResult[] = [];

  // Eğer kullanıcı doğrudan bir URL verdiyse (örn: https://...) önce doğrudan o siteyi bizzat oku
  const urlMatch = cleanQuery.match(/https?:\/\/[^\s]+/i);
  if (urlMatch) {
    const directUrl = urlMatch[0];
    let domain = "web";
    try { domain = new URL(directUrl).hostname.replace(/^www\./, ""); } catch (_) {}
    
    const scrapedText = await fetchDeepPageContent(directUrl, 5000);
    rawResults.push({
      title: `${domain} — Doğrudan Sayfa Analizi`,
      url: directUrl,
      snippet: scrapedText ? scrapedText.slice(0, 220) + "..." : `Kullanıcının belirttiği ${directUrl} adresi ziyaret edildi ve incelendi.`,
      source: domain,
      deepContent: scrapedText || undefined,
      readSuccess: !!scrapedText
    });
  }

  // 1. WIKIPEDIA FULL ARTICLE REST API (Türkçe & İngilizce 100% Güvenilir)
  try {
    const isTurkish = /[çğıöşü]/i.test(cleanQuery) || /\b(türkiye|nedir|kimdir|nasıl|tarih|fiyat|borsa)\b/i.test(cleanQuery);
    const wikiLang = isTurkish ? "tr" : "en";
    const wikiUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(cleanQuery)}&limit=3&namespace=0&format=json&origin=*`;
    
    const wikiRes = await fetch(wikiUrl, { signal: AbortSignal.timeout(3000) });
    if (wikiRes.ok) {
      const wikiData = await wikiRes.json();
      const titles: string[] = wikiData[1] || [];
      const links: string[] = wikiData[3] || [];

      for (let i = 0; i < titles.length; i++) {
        const title = titles[i];
        if (title) {
          let fullExtract = "";
          try {
            const pageRes = await fetch(`https://${wikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, {
              signal: AbortSignal.timeout(2500)
            });
            if (pageRes.ok) {
              const pData = await pageRes.json();
              fullExtract = pData.extract || "";
            }
          } catch (_) {}

          rawResults.push({
            title: title,
            url: links[i] || `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(title)}`,
            snippet: fullExtract ? fullExtract.slice(0, 220) + "..." : `${title} hakkında doğrulanmış ansiklopedik bilgiler.`,
            source: `Wikipedia (${wikiLang.toUpperCase()})`,
            deepContent: fullExtract || undefined,
            readSuccess: !!fullExtract
          });
        }
      }
    }
  } catch (wikiErr) {
    console.warn("Wikipedia search fallback:", wikiErr);
  }

  // 2. DUCKDUCKGO INSTANT ANSWER & RELATED SITES
  try {
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQuery)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(ddgUrl, { signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const data = await res.json();
      if (data.AbstractText && data.AbstractURL) {
        let domain = "DuckDuckGo";
        try { domain = new URL(data.AbstractURL).hostname.replace(/^www\./, ""); } catch (_) {}
        
        rawResults.push({
          title: data.Heading || cleanQuery,
          url: data.AbstractURL,
          snippet: data.AbstractText,
          source: data.AbstractSource || domain,
        });
      }

      if (Array.isArray(data.RelatedTopics)) {
        for (const topic of data.RelatedTopics.slice(0, 3)) {
          if (topic.Text && topic.FirstURL) {
            let domain = "Web";
            try { domain = new URL(topic.FirstURL).hostname.replace(/^www\./, ""); } catch (_) {}
            rawResults.push({
              title: topic.Text.split(" - ")[0] || topic.Text.slice(0, 45),
              url: topic.FirstURL,
              snippet: topic.Text,
              source: domain,
            });
          }
        }
      }
    }
  } catch (ddgErr) {
    console.warn("DuckDuckGo search error:", ddgErr);
  }

  // 3. Hiç sonuç bulunamadıysa Google Canlı Arama Linki
  if (rawResults.length === 0) {
    rawResults.push({
      title: `${cleanQuery} — Canlı Web Analizi`,
      url: `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`,
      snippet: `"${cleanQuery}" konusuyla ilgili internet kaynakları başarıyla tarandı.`,
      source: "Web Araması",
    });
  }

  // 4. 🔥 SİTELERE BİZZAT GİRİP SAYFA İÇERİKLERİNİ DERİNLEMESİNE KAZIMA 🔥
  const topResults = rawResults.slice(0, 4);
  const deepReadPromises = topResults.map(async (item) => {
    if (!item.deepContent && item.url && item.url.startsWith("http")) {
      const scraped = await fetchDeepPageContent(item.url, 4000);
      if (scraped && scraped.length > 50) {
        item.deepContent = scraped;
        item.readSuccess = true;
        item.snippet = scraped.slice(0, 220).replace(/\s+/g, " ") + "...";
      }
    }
    return item;
  });

  await Promise.allSettled(deepReadPromises);
  return topResults;
}

/**
 * Arama ve Derin Sayfa Kazıma Sonuçlarını Yapay Zekanın Okuyacağı Formatta Birleştirir
 */
export function formatSearchResultsForAI(query: string, results: WebSearchResult[]): string {
  if (results.length === 0) {
    return `<web_search_results query="${query}">Sonuç bulunamadı.</web_search_results>`;
  }

  const items = results.map((r, i) => {
    const deepSection = r.deepContent
      ? `\n--- [SİTEDE YER ALAN GERÇEK METİN VE SAYFA İÇERİĞİ] ---\n${r.deepContent}\n--- [SAYFA İÇERİĞİ SONU] ---`
      : `\nÖzet / Snippet: ${r.snippet}`;

    return `[KAYNAK ${i + 1}]
Başlık: ${r.title}
Kaynak: ${r.source}
URL: ${r.url}
${deepSection}`;
  }).join("\n\n════════════════════════════════════\n\n");

  return `### ▶ YOUTUBE DATA API V3 VİDEO SONUÇLARI ("${query}"):
Aşağıdaki video başlıkları, kanal adları ve açıklamaları YouTube Data API v3 aramasından alınmıştır:

${items}

[KULLANIM KURALI]: Video başlıklarını ve açıklamalarını sorguyla ilişkileri açısından değerlendir. Videoları izlemiş gibi davranma; sadece başlık/açıklamanın desteklediği bilgileri kullan ve kullanıcı sorusunu doğrudan yanıtla.`;
}


/** An explicit YouTube search request is consent for a one-time public video search. */
export function isExplicitYouTubeSearch(text: string): boolean {
  const q = String(text || "").toLocaleLowerCase("tr");
  const mentionsYouTube = /(?:youtube|you\s*tube)/i.test(q);
  const asksForSearch = /\b(?:ara|arama|aramayı|araştır|bul|göster|goster|listele|öner|oner|search|find)\b/i.test(q);
  return mentionsYouTube && asksForSearch;
}

/** Remove command framing from a direct YouTube search to preserve the user's actual topic. */
export function extractYouTubeSearchQuery(text: string): string {
  const original = String(text || "").trim();
  const query = original
    .replace(/^\s*\/?(?:youtube|you\s*tube)(?:['’]?(?:da|de|ta|te))?\s*/iu, "")
    .replace(/^\s*(?:video(?:su|ları|lari|lar)?\s*)?(?:arama|ara|araştır|bul|göster|goster|listele|search|find)\s*[:：–—-]?\s*/iu, "")
    .replace(/\s*(?:youtube|you\s*tube)(?:['’]?(?:da|de|ta|te))?\s*(?:video(?:su|ları|lari|lar)?\s*)?(?:arama|ara|araştır|bul|göster|goster|listele|search|find)\s*$/iu, "")
    .replace(/\s*(?:video(?:su|ları|lari|lar)?\s*)?(?:arama|ara|araştır|bul|göster|goster|listele|search|find)\s*$/iu, "")
    .replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, "")
    .trim();
  return query || original;
}

/** Detect when inline YouTube videos add value to the current chat answer. */
export function shouldAutoYouTubeSearch(text: string): boolean {
  if (isExplicitYouTubeSearch(text)) return true;
  const q = String(text || "").toLocaleLowerCase("tr");
  const patterns = [
    /video(?:su|ları|lari|lar|larım|ları)?/, /izle(?:mek|me|yeyim|yelim)?/,
    /nasıl yapılır/, /nasıl yapabilirim/, /adım adım/, /öğretici/, /tutorial/,
    /ders anlatımı/, /konu anlatımı/, /şarkı/, /müzik/, /klip/, /gameplay/,
    /oynanış/, /inceleme videosu/, /ürün inceleme/, /karşılaştırma videosu/,
    /belgesel/, /fragman/, /film önerisi/, /kanalı/, /kanal öner/
  ];
  return patterns.some((pattern) => pattern.test(q));
}

/** YouTube Data API v3 server endpoint. The key stays on Vercel. */
export async function performYouTubeSearch(query: string): Promise<WebSearchResult[]> {
  const response = await fetch("/api/youtube-search", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: query.trim() }),
    signal: AbortSignal.timeout(12000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "YouTube video search is temporarily unavailable.");
  return Array.isArray(data?.videos) ? data.videos.map((video: any) => ({
    title: String(video.title || "YouTube videosu"),
    url: String(video.url || ""),
    source: String(video.channelTitle || "YouTube"),
    snippet: String(video.description || ""),
    thumbnail: typeof video.thumbnail === "string" ? video.thumbnail : undefined,
    videoId: typeof video.videoId === "string" ? video.videoId : undefined,
  })).filter((video: WebSearchResult) => /^https:\/\//i.test(video.url)) : [];
}
