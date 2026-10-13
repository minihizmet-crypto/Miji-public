// Mini AI mobil: görsel içeren sohbet istekleri için (ödev fotoğrafı vb.) görsel okuyabilen modele yönlendirme.
// Sıra: Gemini 2.5 Flash → NVIDIA llama-3.2-vision. Çıkış her zaman OpenAI biçiminde SSE'dir
// (`data: {"choices":[{"delta":{"content":"..."}}]}` ... `data: [DONE]`), böylece uygulama değişmeden okur.
import { makeLineMasker } from "./_mask.js";

const GEMINI_MODEL = "gemini-2.5-flash";
const NVIDIA_MODEL = "meta/llama-3.2-11b-vision-instruct";
const MAX_TOKENS = 8192;
const MAX_IMAGES = 3;


const splitKeys = (...vals) =>
  vals
    .flatMap((v) => String(v || "").split(","))
    .map((k) => k.trim())
    .filter(Boolean);

const shuffle = (arr) => arr.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

export const hasImages = (messages) =>
  messages.some((m) => Array.isArray(m?.content) && m.content.some((p) => p?.type === "image_url" && p?.image_url?.url));

/** Sadece son görselli kullanıcı turunun görsellerini tutar (gövde küçük kalsın). */
export function trimImages(messages) {
  let lastWith = -1;
  messages.forEach((m, i) => {
    if (Array.isArray(m?.content) && m.content.some((p) => p?.type === "image_url")) lastWith = i;
  });
  return messages.map((m, i) => {
    if (!Array.isArray(m?.content)) return m;
    let seen = 0;
    const parts = m.content.filter((p) => {
      if (p?.type !== "image_url") return true;
      if (i !== lastWith) return false;
      return ++seen <= MAX_IMAGES;
    });
    return { ...m, content: parts.length ? parts : "(görsel)" };
  });
}

const textOf = (content) =>
  typeof content === "string" ? content : (content || []).filter((p) => p?.type === "text").map((p) => p.text).join("\n");

export function toGemini(messages) {
  const system = messages.filter((m) => m.role === "system").map((m) => textOf(m.content)).join("\n\n");
  const contents = [];
  for (const m of messages) {
    if (m.role === "system") continue;
    const role = m.role === "assistant" ? "model" : "user";
    const parts = [];
    if (typeof m.content === "string") {
      if (m.content) parts.push({ text: m.content });
    } else {
      for (const p of m.content || []) {
        if (p?.type === "text" && p.text) parts.push({ text: p.text });
        else if (p?.type === "image_url") {
          const mm = String(p.image_url?.url || "").match(/^data:(image\/[\w.+-]+);base64,([\s\S]+)$/);
          if (mm) parts.push({ inlineData: { mimeType: mm[1], data: mm[2] } });
        }
      }
    }
    if (!parts.length) continue;
    // Gemini ardışık aynı rolü sevmez: birleştir.
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push(...parts);
    else contents.push({ role, parts });
  }
  return {
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    contents,
    generationConfig: { maxOutputTokens: MAX_TOKENS, temperature: 0.6 },
  };
}

const sse = (obj) => `data: ${JSON.stringify(obj)}\n\n`;

/** Gemini SSE gövdesini OpenAI biçimine çevirip `write`'a yazar. Başarıyla biterse true. */
async function pumpGemini(body, write) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let wrote = false;
  let finish = "stop";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload) continue;
      let j;
      try {
        j = JSON.parse(payload);
      } catch {
        continue;
      }
      const cand = j?.candidates?.[0];
      const text = (cand?.content?.parts || []).filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("");
      if (text) {
        wrote = true;
        write(sse({ choices: [{ delta: { content: text } }] }));
      }
      if (cand?.finishReason === "MAX_TOKENS") finish = "length";
      else if (cand?.finishReason && cand.finishReason !== "STOP") finish = cand.finishReason === "SAFETY" ? "stop" : "stop";
    }
  }
  if (!wrote) return false;
  write(sse({ choices: [{ delta: {}, finish_reason: finish }] }));
  write("data: [DONE]\n\n");
  return true;
}

// Düşünme bütçesi: sınırsız düşünme cevabı 40-60 sn geciktirip Vercel süre sınırına (60 sn) takılıyordu.
const THINKING_BUDGET = 1536;

async function tryGemini(messages, write) {
  const keys = shuffle(splitKeys(process.env.GEMINI_API_KEYS, process.env.GEMINI_API_KEY));
  const payload = toGemini(messages);
  const withBudget = JSON.stringify({ ...payload, generationConfig: { ...payload.generationConfig, thinkingConfig: { thinkingBudget: THINKING_BUDGET } } });
  const plain = JSON.stringify(payload);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:streamGenerateContent?alt=sse`;
  for (const key of keys.slice(0, 3)) {
    try {
      const call = (body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body });
      let r = await call(withBudget);
      if (r.status === 400) r = await call(plain); // thinkingConfig reddedilirse onsuz dene
      if (!r.ok || !r.body) continue; // 429/403/5xx → sıradaki anahtar
      if (await pumpGemini(r.body, write)) return true;
    } catch {
      /* sıradaki anahtar */
    }
  }
  return false;
}

async function tryNvidia(messages, write) {
  const keys = shuffle(splitKeys(process.env.NVIDIA_API_KEY));
  // Bu model tek görsel + en fazla birkaç tur kabul eder: yalnızca son kullanıcı turunu ve tek görseli gönder.
  const last = messages[messages.length - 1];
  const parts = Array.isArray(last?.content) ? last.content : [{ type: "text", text: String(last?.content || "") }];
  const img = parts.find((p) => p.type === "image_url");
  const txt = parts.filter((p) => p.type === "text").map((p) => p.text).join("\n") || "Görseli açıkla.";
  const sys = messages.filter((m) => m.role === "system").map((m) => textOf(m.content)).join("\n\n");
  const payload = {
    model: NVIDIA_MODEL,
    stream: true,
    max_tokens: 2048,
    temperature: 0.4,
    messages: [...(sys ? [{ role: "system", content: sys }] : []), { role: "user", content: img ? [{ type: "text", text: txt }, img] : txt }],
  };
  for (const key of keys.slice(0, 2)) {
    try {
      const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream", Authorization: `Bearer ${key}` },
        body: JSON.stringify(payload),
      });
      if (!r.ok || !r.body) continue;
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      const masker = makeLineMasker();
      let wrote = false;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        wrote = true;
        write(masker.push(decoder.decode(Buffer.from(value), { stream: true })));
      }
      write(masker.flush());
      if (wrote) return true;
    } catch {
      /* sıradaki */
    }
  }
  return false;
}

/** Görselli isteği işler. `write` SSE parçası alır. Başarılıysa true, hiçbir sağlayıcı cevap veremediyse false. */
export async function streamVision(rawMessages, write) {
  const messages = trimImages(rawMessages);
  if (await tryGemini(messages, write)) return true;
  return tryNvidia(messages, write);
}
