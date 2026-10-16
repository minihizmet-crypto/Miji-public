import { MINI_SYSTEM_PROMPT } from "./_system-prompt.js";

const SERVER_NAME = "mini-ai";
const SERVER_VERSION = "0.1.0";
const PROTOCOL_VERSIONS = new Set(["2025-06-18", "2025-03-26", "2024-11-05"]);
const MAX_BODY_BYTES = 16 * 1024;
const MAX_PROMPT_CHARS = 8000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 3;
const buckets = new Map();

function sendJson(res, status, body, protocolVersion) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (protocolVersion) res.setHeader("MCP-Protocol-Version", protocolVersion);
  return res.end(JSON.stringify(body));
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function clientKey(req) {
  // Vercel supplies these headers for the incoming client. If neither is present,
  // all unknown clients share one bucket rather than bypassing the limit.
  const realIp = String(req.headers?.["x-real-ip"] || "").trim();
  const forwardedIp = String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim();
  return "ip:" + (realIp || forwardedIp || "unknown").slice(0, 128);
}

function rateAllowed(subject) {
  const now = Date.now();
  const bucket = buckets.get(subject);
  if (!bucket || now - bucket.startedAt >= RATE_WINDOW_MS) {
    buckets.set(subject, { startedAt: now, count: 1 });
    return true;
  }
  if (bucket.count >= RATE_LIMIT) return false;
  bucket.count += 1;
  if (buckets.size > 3000) {
    for (const [key, value] of buckets) {
      if (now - value.startedAt >= RATE_WINDOW_MS) buckets.delete(key);
    }
  }
  return true;
}

function textResult(text, isError = false) {
  return {
    content: [{ type: "text", text: String(text) }],
    ...(isError ? { isError: true } : {}),
  };
}

function toolList() {
  return [
    {
      name: "mini_status",
      title: "MiniAI status",
      description: "Read the MiniAI MCP service status and report whether its configured model providers are available. Does not expose credentials.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    },
    {
      name: "mini_chat",
      title: "Ask MiniAI",
      description: "Send a text prompt to MiniAI's configured model service and return its answer. This can consume the owner's configured provider quota. Do not send secrets unless the user explicitly asks.",
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string", minLength: 1, maxLength: MAX_PROMPT_CHARS, description: "The text prompt to send to MiniAI." },
          model: { type: "string", enum: ["fast", "pro"], default: "fast", description: "MiniAI model profile. Both profiles use the configured MiniAI provider chain." },
        },
        required: ["prompt"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
  ];
}

async function askMini(prompt, requestedProfile) {
  const trimmedPrompt = String(prompt || "").trim();
  if (!trimmedPrompt || trimmedPrompt.length > MAX_PROMPT_CHARS) {
    return { ok: false, message: "Prompt must contain 1–8000 characters." };
  }

  const candidates = [
    {
      endpoint: "https://api.polargrid.ai/v1/chat/completions",
      key: String(process.env.POLARGRID_API_KEY || "").trim(),
      model: "qwen-3.8-27b",
    },
    {
      endpoint: "https://api.hcnsec.cn/v1/chat/completions",
      key: String(process.env.HCN_SEC_API_KEY || "").trim(),
      model: "glm-5.3",
    },
  ].filter((candidate) => candidate.key);

  if (!candidates.length) {
    return { ok: false, message: "MiniAI model providers are not configured on the server." };
  }

  // Matches the current MiniAI default provider priority without exposing provider keys.
  let lastStatus = 0;
  for (const candidate of candidates) {
    try {
      const response = await fetch(candidate.endpoint, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + candidate.key,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          model: candidate.model,
          messages: [
            { role: "system", content: MINI_SYSTEM_PROMPT },
            { role: "user", content: trimmedPrompt },
          ],
          stream: false,
          max_tokens: 4096,
          temperature: requestedProfile === "pro" ? 0.35 : 0.6,
        }),
        signal: AbortSignal.timeout(45_000),
      });
      lastStatus = response.status;
      const data = await response.json().catch(() => ({}));
      const answer = data?.choices?.[0]?.message?.content;
      if (response.ok && typeof answer === "string" && answer.trim()) {
        return { ok: true, text: answer.trim(), profile: requestedProfile };
      }
    } catch {
      // Try the next configured provider; do not expose credentials or upstream error bodies.
    }
  }
  return {
    ok: false,
    message: lastStatus === 429
      ? "MiniAI's configured providers are rate-limited. Try again later."
      : "MiniAI could not get a response from its configured providers.",
  };
}

export default async function handler(req, res) {
  res.setHeader("Allow", "GET, HEAD, POST, DELETE, OPTIONS");
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  // HEAD is useful for endpoint health checks and follows GET without a body.
  if (req.method === "HEAD") {
    res.setHeader("Cache-Control", "no-store");
    res.statusCode = 200;
    return res.end();
  }
  // This MCP endpoint is stateless, so there is no session to terminate.
  if (req.method === "DELETE") {
    res.setHeader("Cache-Control", "no-store");
    return res.status(204).end();
  }
  if (req.method === "GET") {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      service: "MiniAI MCP",
      protocol: "MCP Streamable HTTP",
      status: "anonymous-temporary-mode",
    });
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const contentLength = Number(req.headers?.["content-length"] || 0);
  if (contentLength > MAX_BODY_BYTES) return res.status(413).json({ error: "request_too_large" });

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { return sendJson(res, 400, rpcError(null, -32700, "Parse error")); }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return sendJson(res, 400, rpcError(null, -32600, "Invalid Request"));
  }
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) {
    return sendJson(res, 413, rpcError(body.id ?? null, -32600, "Request too large"));
  }

  const id = Object.prototype.hasOwnProperty.call(body, "id") ? body.id : null;
  const method = String(body.method || "");
  const params = body.params && typeof body.params === "object" ? body.params : {};

  if (method === "notifications/initialized" || method.startsWith("notifications/")) {
    res.statusCode = 202;
    res.setHeader("Cache-Control", "no-store");
    return res.end();
  }

  if (method === "initialize") {
    const requested = String(params.protocolVersion || "2025-03-26");
    const protocolVersion = PROTOCOL_VERSIONS.has(requested) ? requested : "2025-03-26";
    return sendJson(res, 200, {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        instructions: "MiniAI provides read-only status and text-generation tools. It cannot execute shell commands or modify files.",
      },
    }, protocolVersion);
  }

  if (method === "ping") return sendJson(res, 200, { jsonrpc: "2.0", id, result: {} });
  if (method === "tools/list") return sendJson(res, 200, { jsonrpc: "2.0", id, result: { tools: toolList() } });

  if (method === "tools/call") {
    if (!rateAllowed(clientKey(req))) {
      res.setHeader("Retry-After", "60");
      return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult("Temporary anonymous mode allows 3 tool calls per minute per IP. Try again shortly.", true) });
    }

    const name = String(params.name || "");
    const args = params.arguments && typeof params.arguments === "object" ? params.arguments : {};

    if (name === "mini_status") {
      return sendJson(res, 200, {
        jsonrpc: "2.0",
        id,
        result: textResult(JSON.stringify({
          service: "MiniAI MCP",
          version: SERVER_VERSION,
          status: "ok",
          auth: "not-required (temporary anonymous mode)",
          providers: {
            polargrid: Boolean(String(process.env.POLARGRID_API_KEY || "").trim()),
            hcnsec: Boolean(String(process.env.HCN_SEC_API_KEY || "").trim()),
          },
          tools: ["mini_status", "mini_chat"],
          limits: { callsPerMinutePerIp: RATE_LIMIT, promptCharacters: MAX_PROMPT_CHARS },
        }, null, 2)),
      });
    }

    if (name === "mini_chat") {
      if (typeof args.prompt !== "string") {
        return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult("The prompt argument is required.", true) });
      }
      const result = await askMini(args.prompt, args.model === "pro" ? "pro" : "fast");
      return sendJson(res, 200, {
        jsonrpc: "2.0",
        id,
        result: result.ok ? textResult(result.text) : textResult(result.message, true),
      });
    }

    return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult("Unknown MiniAI tool.", true) });
  }

  return sendJson(res, 200, rpcError(id, -32601, "Method not found"));
}
