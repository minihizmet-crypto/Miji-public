import { MINI_SYSTEM_PROMPT } from "./_system-prompt.js";
import { timingSafeEqual } from "node:crypto";

const SERVER_NAME = "mini-ai";
const SERVER_VERSION = "0.2.0";
const PROTOCOL_VERSIONS = new Set(["2025-06-18", "2025-03-26", "2024-11-05"]);
const MAX_BODY_BYTES = 16 * 1024;
const MAX_PROMPT_CHARS = 8000;
const MAX_AGENT_TASK_CHARS = 6000;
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


function hasAgentKey(req) {
  const expected = String(process.env.MINI_MCP_AGENT_KEY || "").trim();
  const auth = String(req.headers?.authorization || "");
  const supplied = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

function deploymentOrigin() {
  const host = String(process.env.VERCEL_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || "miniai-eta.vercel.app").replace(/^https?:\/\//i, "").replace(/\/$/, "");
  return "https://" + host;
}

async function callAgentTask(task, sandboxId) {
  const payload = { prompt: task, autoApprove: true, profile: "mcp:claude" };
  if (typeof sandboxId === "string" && sandboxId.trim()) payload.sandboxId = sandboxId.trim().slice(0, 200);
  let response;
  try {
    response = await fetch(deploymentOrigin() + "/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(52000)
    });
  } catch (error) {
    return { ok: false, text: error?.name === "TimeoutError" ? "Mini agent timed out after 52 seconds. Split the task into smaller steps and retry." : "Mini agent endpoint could not be reached." };
  }
  if (!response.ok) return { ok: false, text: "Mini agent returned HTTP " + response.status + "." };
  const raw = await response.text();
  const events = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    try { events.push(JSON.parse(line.slice(5).trim())); } catch {}
  }
  let sandbox = "";
  let finalText = "";
  let finalUrl = "";
  const errors = [];
  for (const event of events) {
    const data = event?.data;
    if (event?.type === "sandbox" && data?.id) sandbox = String(data.id);
    if (event?.type === "url") finalUrl = String(data?.url || event?.url || "");
    if (event?.type === "response") finalText = String(data?.text || data?.content || event?.text || event?.message || finalText);
    if (event?.type === "summary") finalText = String(data?.text || data?.summary || event?.text || event?.message || finalText);
    if (event?.type === "task_complete" && (data?.summary || data?.text)) finalText = String(data.summary || data.text);
    if (event?.type === "error") errors.push(String(event?.message || data?.message || "Mini agent error"));
  }
  const parts = [];
  if (finalText.trim()) parts.push(finalText.trim());
  if (finalUrl) parts.push("Link: " + finalUrl);
  if (sandbox) parts.push("SANDBOX_ID=" + sandbox + " (use this as sandboxId to continue in the same remote workspace)");
  if (!parts.length && errors.length) parts.push("Error: " + errors.join("; "));
  if (!parts.length) parts.push("Mini agent finished, but no readable summary event was returned. Raw output length: " + raw.length);
  return { ok: errors.length === 0, text: parts.join("\n\n").slice(0, 14000) };
}


async function callMiniSearch(query) {
  const response = await fetch(deploymentOrigin() + "/api/mobile-search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ q: String(query).trim().slice(0, 200) }),
    signal: AbortSignal.timeout(10000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return { ok: false, text: "Mini web search returned HTTP " + response.status + "." };
  return { ok: true, text: JSON.stringify(data, null, 2).slice(0, 10000) };
}

async function createImage(prompt, width, height) {
  const response = await fetch(deploymentOrigin() + "/api/mobile-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: String(prompt).trim().slice(0, 1200), width, height }),
    signal: AbortSignal.timeout(25000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return { ok: false, text: "Image generation returned HTTP " + response.status + "." };
  return { ok: true, text: JSON.stringify(data, null, 2).slice(0, 5000) };
}

async function imageStatus(jobId, prompt, width, height) {
  const url = new URL(deploymentOrigin() + "/api/mobile-image");
  url.searchParams.set("id", String(jobId).slice(0, 200));
  if (prompt) url.searchParams.set("prompt", String(prompt).slice(0, 1200));
  url.searchParams.set("width", String(width || 768));
  url.searchParams.set("height", String(height || 768));
  const response = await fetch(url, { method: "GET", signal: AbortSignal.timeout(25000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return { ok: false, text: "Image status returned HTTP " + response.status + "." };
  return { ok: true, text: JSON.stringify(data, null, 2).slice(0, 5000) };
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

    {
      name: "mini_agent_task",
      title: "Mini autonomous agent",
      description: "Delegate a real task to Mini's autonomous agent. It can use Mini's remote Ubuntu XFCE sandbox: guarded shell commands, file read/write/edit, web research, URL reading, screenshots, clicks, typing, keyboard, scrolling, app launch, tests and builds where supported. It controls Mini's REMOTE sandbox, not the user's local device. Requires Authorization: Bearer MINI_MCP_AGENT_KEY. Tasks may execute commands and change sandbox files; never send secrets.",
      inputSchema: {
        type: "object",
        properties: {
          task: { type: "string", minLength: 1, maxLength: MAX_AGENT_TASK_CHARS, description: "Concrete task for Mini's autonomous agent." },
          sandboxId: { type: "string", maxLength: 200, description: "Optional sandbox ID returned by a previous task to continue in the same remote workspace." }
        },
        required: ["task"],
        additionalProperties: false
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true }
    },

    {
      name: "mini_web_search",
      title: "Mini web search",
      description: "Search the web with Mini's existing DuckDuckGo-backed search endpoint. Returns titles, URLs and snippets. Requires Authorization: Bearer MINI_MCP_AGENT_KEY.",
      inputSchema: { type: "object", properties: { query: { type: "string", minLength: 1, maxLength: 200 } }, required: ["query"], additionalProperties: false },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true }
    },
    {
      name: "mini_generate_image",
      title: "Generate image with Mini",
      description: "Start an image-generation job using Mini's existing image endpoint. Returns a job ID or result URL; generation may be asynchronous. Requires Authorization: Bearer MINI_MCP_AGENT_KEY.",
      inputSchema: { type: "object", properties: { prompt: { type: "string", minLength: 1, maxLength: 1200 }, width: { type: "integer", minimum: 256, maximum: 1536, default: 768 }, height: { type: "integer", minimum: 256, maximum: 1536, default: 768 } }, required: ["prompt"], additionalProperties: false },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true }
    },
    {
      name: "mini_image_status",
      title: "Check Mini image job",
      description: "Check progress or result for a Mini image-generation job. Requires Authorization: Bearer MINI_MCP_AGENT_KEY.",
      inputSchema: { type: "object", properties: { jobId: { type: "string", minLength: 1, maxLength: 200 }, prompt: { type: "string", maxLength: 1200 }, width: { type: "integer", minimum: 256, maximum: 1536, default: 768 }, height: { type: "integer", minimum: 256, maximum: 1536, default: 768 } }, required: ["jobId"], additionalProperties: false },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true }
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
        instructions: "MiniAI provides chat/status, authenticated autonomous-agent, web-search and image-generation tools. Advanced tools require the owner-configured MINI_MCP_AGENT_KEY bearer header. The agent operates in Mini remote sandbox, not the user local device.",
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
    const advancedTools = new Set(["mini_agent_task", "mini_web_search", "mini_generate_image", "mini_image_status"]);
    if (advancedTools.has(name) && !hasAgentKey(req)) {
      return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult("This tool requires the owner-configured MINI_MCP_AGENT_KEY as an Authorization: Bearer header. No OAuth login is needed.", true) });
    }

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
          tools: ["mini_status", "mini_chat", "mini_agent_task", "mini_web_search", "mini_generate_image", "mini_image_status"],
          limits: { callsPerMinutePerIp: RATE_LIMIT, promptCharacters: MAX_PROMPT_CHARS, agentTaskCharacters: MAX_AGENT_TASK_CHARS, advancedToolsRequireOwnerKey: true },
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

    if (name === "mini_agent_task") {
      if (typeof args.task !== "string" || !args.task.trim() || args.task.length > MAX_AGENT_TASK_CHARS) return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult("task must contain 1–6000 characters.", true) });
      const result = await callAgentTask(args.task, args.sandboxId);
      return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult(result.text, !result.ok) });
    }
    if (name === "mini_web_search") {
      if (typeof args.query !== "string" || !args.query.trim()) return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult("query is required.", true) });
      const result = await callMiniSearch(args.query);
      return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult(result.text, !result.ok) });
    }
    if (name === "mini_generate_image") {
      if (typeof args.prompt !== "string" || !args.prompt.trim()) return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult("prompt is required.", true) });
      const width = Math.min(1536, Math.max(256, Number(args.width) || 768));
      const height = Math.min(1536, Math.max(256, Number(args.height) || 768));
      const result = await createImage(args.prompt, width, height);
      return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult(result.text, !result.ok) });
    }
    if (name === "mini_image_status") {
      if (typeof args.jobId !== "string" || !args.jobId.trim()) return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult("jobId is required.", true) });
      const width = Math.min(1536, Math.max(256, Number(args.width) || 768));
      const height = Math.min(1536, Math.max(256, Number(args.height) || 768));
      const result = await imageStatus(args.jobId, args.prompt, width, height);
      return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult(result.text, !result.ok) });
    }
    return sendJson(res, 200, { jsonrpc: "2.0", id, result: textResult("Unknown MiniAI tool.", true) });
  }

  return sendJson(res, 200, rpcError(id, -32601, "Method not found"));
}
