export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  // Temporary anonymous mode: do not advertise this endpoint as an OAuth-protected
  // resource, otherwise MCP clients may start the OAuth flow and hit callback errors.
  return res.status(404).json({ error: "oauth_not_required", message: "Temporary anonymous MCP mode is enabled." });
}
