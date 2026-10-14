import { hasImages, streamVision } from "./_mobile-vision.js";
import { maskObject } from "./_mask.js";

// Mini AI mobil sohbet proxy (SSE). Vercel Hobby, commit yazarı takım üyesi değilse dağıtımı BLOCKED yapar; bu dosyayı değiştiren commit hesabın kimliğiyle atılmalı.
const buckets = new Map();
const WINDOW = 60_000;
const LIMIT = 20;
const MAX_BODY = 4 * 1024 * 1024; // görselli (ödev fotoğrafı) istekler için; Vercel gövde sınırı 4,5 MB
const MAX_TOKENS = 8192;

// İstemcinin model adını sağlayıcı modeline çevir. PolarGrid'de test edilmiş tek model
// qwen-3.8-27b'dir (web chat.js'te de fast/pro/joy hep bunu kullanır); kalite farkı
// istemcinin sistem mesajındaki model/çaba promptlarından gelir. Bilinmeyen ad varsayılana düşer.
const MODEL_MAP = {
  fast: "qwen-3.8-27b",
  joy: "qwen-3.8-27b",
  pro: "qwen-3.8-27b",
};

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

function getKey() {
  // Web sohbetiyle (api/chat.js) aynı anahtar kaynağı: POLARGRID_API_KEY
  return String(process.env.POLARGRID_API_KEY || "").trim();
}

export default async function handler(req, res) {
  // Vercel'in res nesnesinde Express'in res.set() fonksiyonu yok; hata yollarının çökmemesi için ekle.
  if (typeof res.set !== "function") {
    res.set = (headers) => {
      for (const [k, v] of Object.entries(headers || {})) res.setHeader(k, v);
      return res;
    };
  }
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-cache, no-transform",
  };

  if (req.method === "OPTIONS") return res.status(204).set(cors).end();
  if (req.method !== "POST") return res.status(405).set(cors).json({ error: "Only POST is supported." });

  const ip = clientIp(req);
  if (!allowed(ip)) return res.status(429).set({ ...cors, "Retry-After": "60" }).json({ error: "Rate limit exceeded." });

  const contentLength = Number(req.headers?.["content-length"] || 0);
  if (contentLength > MAX_BODY) return res.status(413).set(cors).json({ error: "Request too large." });

  const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-40) : [];
  if (!messages.length) return res.status(400).set(cors).json({ error: "messages is required." });

  // Görselli istek (ödev fotoğrafı vb.): görsel okuyabilen modele git (Gemini → NVIDIA vision).
  // Başlıklar hemen gönderilir ve 8 sn'de bir ": ping" yazılır: model uzun düşünürken bağlantı sessiz kalıp kopmasın/donmuş görünmesin.
  if (hasImages(messages)) {
    res.writeHead(200, { ...cors, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.write(": baslandi\n\n");
    const ping = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        /* bağlantı kapandı */
      }
    }, 8000);
    let ok = false;
    try {
      ok = await streamVision(messages, (chunk) => res.write(chunk));
    } catch {
      ok = false;
    } finally {
      clearInterval(ping);
    }
    if (!ok) {
      const msg = "\n\nGörsel okuyan model şu an yanıt vermedi, birkaç saniye sonra tekrar dene.";
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: msg } }] })}\n\ndata: [DONE]\n\n`);
    }
    return res.end();
  }

  const key = getKey();
  if (!key) return res.status(500).set(cors).json({ error: "PolarGrid server key is not configured." });

  // "pro" seçimi önce hcnsec (glm-5.3) sağlayıcısına gider; anahtar yoksa/hata verirse PolarGrid yedekler.
  const hcnKey = String(process.env.HCN_SEC_API_KEY || "").trim();
  const wantPro = String(req.body?.model || "").trim() === "pro";
  const upstreamModel = MODEL_MAP[String(req.body?.model || "").trim()] || "qwen-3.8-27b";

  const makeCall = (provider, withMax) =>
    provider === "hcnsec"
      ? fetch("https://api.hcnsec.cn/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
            Authorization: `Bearer ${hcnKey}`,
          },
          body: JSON.stringify({
            model: "glm-5.3",
            messages,
            stream: true,
            ...(withMax ? { max_tokens: MAX_TOKENS } : {}),
          }),
        })
      : fetch("https://api.polargrid.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model: upstreamModel,
            messages,
            stream: true,
            ...(withMax ? { max_tokens: MAX_TOKENS } : {}),
          }),
        });

  // Sıra: pro + hcnsec anahtarı varsa hcnsec → PolarGrid; aksi halde doğrudan PolarGrid.
  const chain = wantPro && hcnKey ? ["hcnsec", "polargrid"] : ["polargrid"];
  let upstream = null;
  let lastDetail = "";
  for (const provider of chain) {
    let attempt = await makeCall(provider, true);
    // Sağlayıcı max_tokens parametresini reddederse onsuz tekrar dene.
    if ((attempt.status === 400 || attempt.status === 422) && attempt.body) {
      attempt = await makeCall(provider, false);
    }
    if (attempt.ok && attempt.body) {
      upstream = attempt;
      break;
    }
    lastDetail = await attempt.text().catch(() => "");
  }

  if (!upstream) {
    return res.status(502).set({ ...cors, "Content-Type": "application/json" }).json({
      error: "Upstream request failed.",
      detail: lastDetail.slice(0, 500),
    });
  }

  try {
    res.writeHead(200, {
      ...cors,
      "Content-Type": "text/event-stream; charset=utf-8",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const reader = upstream.body.getReader();

    // Akış satır satır işlenir:
    //  (1) Sağlayıcının `model` alanı "Mini" ile maskelenir (model kimliği asla istemciye sızmaz).
    //  (2) `usage` alanı geçerse istemciye ayrı bir `usage` olayı olarak iletilir
    //      (günlük token kotası istemcide bu değerle düşülür).
    //  (3) Diğer tüm satırlar (boş satırlar, `[DONE]`, yorumlar) aynen geçirilir.
    const decoder = new TextDecoder();
    let tail = "";

    const emitLine = (line, hadNewline) => {
      let out = line;
      const trimmed = line.trim();
      if (trimmed.startsWith("data:")) {
        const payload = trimmed.slice(5).trim();
        if (payload && payload !== "[DONE]") {
          try {
            const j = JSON.parse(payload);
            if (j && typeof j === "object") {
              maskObject(j);
              // OpenAI biçiminde usage genelde son parçada üst düzeyde gelir; bazı sağlayıcılar
              // choices[0].usage içine koyar. İkisini de tara.
              const u = (j.usage && typeof j.usage === "object" ? j.usage : null) || (j.choices?.[0]?.usage && typeof j.choices[0].usage === "object" ? j.choices[0].usage : null);
              if (u) {
                res.write(`data: {"usage":${JSON.stringify(u)}}\n\n`);
              }
              out = "data: " + JSON.stringify(j);
            }
          } catch {
            /* JSON değil: normal akış, dokunma */
          }
        }
      }
      res.write(out + (hadNewline ? "\n" : ""));
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      tail += decoder.decode(Buffer.from(value), { stream: true });
      let nl;
      while ((nl = tail.indexOf("\n")) >= 0) {
        emitLine(tail.slice(0, nl), true);
        tail = tail.slice(nl + 1);
      }
    }
    if (tail) emitLine(tail, false);

    res.end();
  } catch (error) {
    if (!res.headersSent) {
      return res.status(502).set({ ...cors, "Content-Type": "application/json" }).json({
        error: error instanceof Error ? error.message : "Upstream connection failed.",
      });
    }
    res.end();
  }
}
