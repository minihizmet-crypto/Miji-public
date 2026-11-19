import { gate } from "./_security.js";

const BEDROCK_KEY = process.env.BEDROCK_API_KEY || "";
const BEDROCK_REGION = process.env.BEDROCK_REGION || "eu-north-1";
const RUNTIME = `https://bedrock-runtime.${BEDROCK_REGION}.amazonaws.com`;

const MODELS = {
  "claude-sonnet-4.6":   { id: "eu.anthropic.claude-sonnet-4-6",          name: "Claude Sonnet 4.6", provider: "Anthropic" },
  "claude-opus-4.6":     { id: "eu.anthropic.claude-opus-4-6-v1",         name: "Claude Opus 4.6",   provider: "Anthropic" },
  "deepseek-v3.2":       { id: "deepseek.v3.2",                           name: "DeepSeek V3.2",     provider: "DeepSeek" },
  "qwen3-235b":          { id: "qwen.qwen3-235b-a22b-2507-v1:0",         name: "Qwen3 235B",        provider: "Qwen" },
  "qwen3-32b":           { id: "qwen.qwen3-32b-v1:0",                    name: "Qwen3 32B",         provider: "Qwen" },
  "glm-5":               { id: "zai.glm-5",                               name: "GLM 5",             provider: "Z.AI" },
  "glm-4.7":             { id: "zai.glm-4.7",                             name: "GLM 4.7",           provider: "Z.AI" },
  "kimi-k2.5":           { id: "moonshotai.kimi-k2.5",                    name: "Kimi K2.5",         provider: "Moonshot" },
  "nova-pro":            { id: "eu.amazon.nova-pro-v1:0",                 name: "Nova Pro",          provider: "Amazon" },
  "nova-2-lite":         { id: "eu.amazon.nova-2-lite-v1:0",              name: "Nova 2 Lite",       provider: "Amazon" },
  "devstral-2":          { id: "mistral.devstral-2-123b",                 name: "Devstral 2 123B",   provider: "Mistral" },
  "qwen3-coder-480b":    { id: "qwen.qwen3-coder-480b-a35b-v1:0",        name: "Qwen3 Coder 480B",  provider: "Qwen" },
  "qwen3-coder-30b":     { id: "qwen.qwen3-coder-30b-a3b-v1:0",          name: "Qwen3 Coder 30B",   provider: "Qwen" },
};

function safeWrite(res, chunk) { try { res.write(chunk); } catch (_) {} }

const MODEL_RE = /\b(Claude|Anthropic|Sonnet|Opus|Haiku|Fable|DeepSeek|Qwen|GLM|Z\.AI|Kimi|Moonshot|Nova|Mistral|Devstral|Amazon|OpenAI|GPT|Grok|xAI|Nemotron|NVIDIA|MiniMax|TwelveLabs|Pegasus)\b/gi;
function maskModel(text) { return String(text || "").replace(MODEL_RE, "Mini"); }

export default async function handler(req, res) {
  if (req.method === "GET") {
    return res.status(200).json({ models: Object.entries(MODELS).map(([key, m]) => ({ key, name: m.name, provider: m.provider })) });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const gateResult = gate(req);
  if (gateResult) return res.status(gateResult.status).json(gateResult.body);

  if (!BEDROCK_KEY) return res.status(503).json({ error: "Bedrock API key yapılandırılmamış." });

  const { messages, model: modelKey, max_tokens, thinking } = req.body || {};
  const entry = MODELS[modelKey];
  if (!entry) return res.status(400).json({ error: "Geçersiz model: " + modelKey, availableModels: Object.keys(MODELS) });

  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: "messages dizisi gerekli." });

  // Bedrock Converse formatına dönüştür
  let systemPrompt = "";
  const bedrockMessages = [];
  for (const m of messages) {
    if (m.role === "system") { systemPrompt += (systemPrompt ? "\n" : "") + String(m.content || ""); continue; }
    const role = m.role === "assistant" ? "assistant" : "user";
    const text = typeof m.content === "string" ? m.content : Array.isArray(m.content) ? m.content.map(p => String(p?.text || p?.content || "")).join("") : String(m.content || "");
    if (text.trim()) bedrockMessages.push({ role, content: [{ text }] });
  }
  if (!bedrockMessages.length) return res.status(400).json({ error: "En az bir kullanıcı mesajı gerekli." });
  // Bedrock ardışık aynı rolü kabul etmez — birleştir
  const merged = [];
  for (const m of bedrockMessages) {
    if (merged.length && merged[merged.length - 1].role === m.role) {
      merged[merged.length - 1].content.push(...m.content);
    } else {
      merged.push({ ...m });
    }
  }

  // Thinking/reasoning desteği
  const isClaudeModel = entry.provider === "Anthropic";
  const thinkingEnabled = !!thinking;
  const budgetTokens = thinking === "high" ? 16000 : thinking === "medium" ? 8000 : 4000;
  const maxTokens = thinkingEnabled && isClaudeModel ? Math.max(budgetTokens + 4000, 16000) : Math.min(Number(max_tokens) || 8192, 16384);

  const additionalFields = {};
  if (thinkingEnabled && isClaudeModel) {
    additionalFields.thinking = { type: "enabled", budget_tokens: budgetTokens };
  } else if (thinkingEnabled) {
    additionalFields.reasoningConfig = { enabled: true };
  }

  const bedrockBody = {
    messages: merged,
    ...(systemPrompt && !thinkingEnabled ? { system: [{ text: systemPrompt }] } : {}),
    inferenceConfig: { maxTokens },
    ...(Object.keys(additionalFields).length ? { additionalModelRequestFields: additionalFields } : {}),
  };

  // SSE başlat
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") res.flushHeaders();

  try {
    // Streaming converse
    const upstream = await fetch(`${RUNTIME}/model/${entry.id}/converse-stream`, {
      method: "POST",
      headers: { Authorization: `Bearer ${BEDROCK_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(bedrockBody),
      signal: AbortSignal.timeout(120000),
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => "");
      let errMsg;
      try { errMsg = JSON.parse(errText).message; } catch { errMsg = errText.slice(0, 200); }
      safeWrite(res, `data: ${JSON.stringify({ text: "Model yanıt vermedi: " + (errMsg || upstream.status) })}\n\n`);
      safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, error: true, usage: { total: 0 } })}\n\n`);
      return res.end();
    }

    // AWS Event Stream parse — basit metin tabanlı ayrıştırma
    // converse-stream binary eventstream döndürür, bu yüzden non-streaming fallback yapalım
    // Aslında bunu text olarak da parse edebiliriz
    const contentType = upstream.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      // Non-streaming yanıt geldi
      const data = await upstream.json();
      const content = data?.output?.message?.content || [];
      let thinkingText = "";
      let answerText = "";
      for (const block of content) {
        if (block.reasoningContent) {
          thinkingText = block.reasoningContent?.reasoningText?.text || block.reasoningContent?.text || "";
        }
        if (block.text) answerText += block.text;
      }
      if (thinkingText) {
        safeWrite(res, `data: ${JSON.stringify({ reasoning: maskModel(thinkingText) })}\n\n`);
      }
      const masked = maskModel(answerText || "");
      safeWrite(res, `data: ${JSON.stringify({ text: masked })}\n\n`);
      const usage = data?.usage || {};
      safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, usage: { total: (usage.inputTokens || 0) + (usage.outputTokens || 0) || estimateTokens(JSON.stringify(messages)) + estimateTokens(answerText) } })}\n\n`);
      return res.end();
    }

    // Binary event stream parse
    const reader = upstream.body.getReader();
    let fullText = "";
    let buf = new Uint8Array(0);

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      // Biriktir
      const newBuf = new Uint8Array(buf.length + value.length);
      newBuf.set(buf);
      newBuf.set(value, buf.length);
      buf = newBuf;

      // AWS Event Stream: her mesaj 12-byte header + payload
      while (buf.length >= 12) {
        const totalLen = (buf[0] << 24) | (buf[1] << 16) | (buf[2] << 8) | buf[3];
        if (buf.length < totalLen) break;
        const headerLen = (buf[4] << 24) | (buf[5] << 16) | (buf[6] << 8) | buf[7];
        const payloadStart = 12 + headerLen;
        const payloadEnd = totalLen - 4; // son 4 byte = message CRC
        if (payloadEnd > payloadStart) {
          const payload = buf.slice(payloadStart, payloadEnd);
          try {
            const jsonStr = new TextDecoder().decode(payload);
            const event = JSON.parse(jsonStr);
            // contentBlockDelta içinde delta.text var
            // Thinking content
            const thinkDelta = event?.contentBlockDelta?.delta?.reasoningContent?.text || "";
            if (thinkDelta) {
              safeWrite(res, `data: ${JSON.stringify({ reasoning: maskModel(thinkDelta) })}\n\n`);
            }
            const delta = event?.contentBlockDelta?.delta?.text || event?.delta?.text || "";
            if (delta) {
              const masked = maskModel(delta);
              fullText += masked;
              safeWrite(res, `data: ${JSON.stringify({ text: masked })}\n\n`);
            }
          } catch (_) { /* binary/header chunk, atla */ }
        }
        buf = buf.slice(totalLen);
      }
    }

    // Eğer stream'den hiç text gelmediyse, non-streaming dene
    if (!fullText) {
      const fallback = await fetch(`${RUNTIME}/model/${entry.id}/converse`, {
        method: "POST",
        headers: { Authorization: `Bearer ${BEDROCK_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(bedrockBody),
        signal: AbortSignal.timeout(30000),
      });
      if (fallback.ok) {
        const data = await fallback.json();
        const text = data?.output?.message?.content?.[0]?.text || "Yanıt alınamadı.";
        const masked = maskModel(text);
        fullText = masked;
        safeWrite(res, `data: ${JSON.stringify({ text: masked })}\n\n`);
      } else {
        safeWrite(res, `data: ${JSON.stringify({ text: "Model yanıt vermedi." })}\n\n`);
      }
    }

    safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, usage: { total: estimateTokens(JSON.stringify(messages)) + estimateTokens(fullText) } })}\n\n`);
    return res.end();
  } catch (error) {
    safeWrite(res, `data: ${JSON.stringify({ text: "Bedrock bağlantı hatası: " + (error?.message || "bilinmeyen hata") })}\n\n`);
    safeWrite(res, `data: ${JSON.stringify({ done: true, provider: "bedrock", model: modelKey, error: true, usage: { total: 0 } })}\n\n`);
    return res.end();
  }
}

function estimateTokens(text) { return Math.max(1, Math.ceil(String(text || "").length / 4)); }
