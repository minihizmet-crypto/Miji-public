import { getMcpOAuthConfig } from "./_mcp-auth.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "public, max-age=300");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const config = getMcpOAuthConfig();
  if (!config) {
    return res.status(503).json({
      error: "oauth_not_configured",
      message: "Configure MCP_OAUTH_ISSUER, MCP_OAUTH_JWKS_URL, and MCP_OAUTH_AUDIENCE before connecting ChatGPT.",
    });
  }

  const resource = String(process.env.MCP_RESOURCE_URL || "https://miniai-eta.vercel.app/api/mcp");
  return res.status(200).json({
    resource,
    authorization_servers: [config.issuer],
    bearer_methods_supported: ["header"],
    scopes_supported: [config.requiredScope],
    resource_documentation: "https://github.com/minihizmet-crypto/Miji/blob/feat/chatgpt-mcp-oauth/docs/CHATGPT-MCP.md",
  });
}
