import { createPublicKey, verify as verifySignature } from "node:crypto";

const CLOCK_SKEW_SECONDS = 60;
const JWKS_CACHE_MS = 5 * 60 * 1000;
let jwksCache = { expiresAt: 0, keys: [] };

function b64urlJson(segment) {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
}

function asStringArray(value) {
  if (Array.isArray(value)) return value.map(String);
  return value == null ? [] : [String(value)];
}

function requiredEnv() {
  // Public Auth0 resource-server settings have safe defaults for this deployment.
  // Environment variables can override them for a different Auth0 tenant/API.
  const issuer = String(process.env.MCP_OAUTH_ISSUER || "https://dev-57nq45ta3robs33n.us.auth0.com/").trim();
  const jwksUrl = String(process.env.MCP_OAUTH_JWKS_URL || "https://dev-57nq45ta3robs33n.us.auth0.com/.well-known/jwks.json");
  const audience = String(process.env.MCP_OAUTH_AUDIENCE || "https://miniai-eta.vercel.app/api/mcp");
  const requiredScope = String(process.env.MCP_OAUTH_REQUIRED_SCOPE || "mini.use");
  if (!issuer || !jwksUrl || !audience) return null;
  try {
    if (new URL(issuer).protocol !== "https:" || new URL(jwksUrl).protocol !== "https:") return null;
  } catch {
    return null;
  }
  return { issuer, jwksUrl, audience, requiredScope };
}

async function getJwks(url) {
  if (jwksCache.expiresAt > Date.now() && jwksCache.keys.length) return jwksCache.keys;
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("JWKS unavailable");
  const body = await response.json();
  if (!Array.isArray(body?.keys)) throw new Error("Invalid JWKS");
  jwksCache = {
    keys: body.keys.filter((key) => key && key.kty === "RSA" && key.use !== "enc" && typeof key.kid === "string"),
    expiresAt: Date.now() + JWKS_CACHE_MS,
  };
  return jwksCache.keys;
}

export async function verifyMcpAccessToken(token) {
  const config = requiredEnv();
  if (!config) return { ok: false, reason: "oauth_not_configured" };

  const parts = String(token || "").split(".");
  if (parts.length !== 3 || parts.some((part) => !part)) return { ok: false, reason: "invalid_token" };

  let header;
  let claims;
  try {
    header = b64urlJson(parts[0]);
    claims = b64urlJson(parts[1]);
  } catch {
    return { ok: false, reason: "invalid_token" };
  }

  // Deliberately accept only RSA/SHA-256 signed access tokens; reject alg=none and algorithm confusion.
  if (header?.alg !== "RS256" || typeof header?.kid !== "string") return { ok: false, reason: "invalid_token" };

  let jwks;
  try {
    jwks = await getJwks(config.jwksUrl);
  } catch {
    return { ok: false, reason: "auth_service_unavailable" };
  }
  const jwk = jwks.find((key) => key.kid === header.kid);
  if (!jwk) {
    jwksCache.expiresAt = 0;
    try {
      jwks = await getJwks(config.jwksUrl);
    } catch {
      return { ok: false, reason: "auth_service_unavailable" };
    }
  }
  const selectedKey = jwks.find((key) => key.kid === header.kid);
  if (!selectedKey) return { ok: false, reason: "invalid_token" };

  let signatureValid = false;
  try {
    const publicKey = createPublicKey({ key: selectedKey, format: "jwk" });
    signatureValid = verifySignature(
      "RSA-SHA256",
      Buffer.from(parts[0] + "." + parts[1]),
      publicKey,
      Buffer.from(parts[2], "base64url"),
    );
  } catch {
    return { ok: false, reason: "invalid_token" };
  }
  if (!signatureValid) return { ok: false, reason: "invalid_token" };

  const now = Math.floor(Date.now() / 1000);
  const issuer = String(claims?.iss || "");
  if (issuer !== config.issuer) return { ok: false, reason: "invalid_token" };
  if (!asStringArray(claims?.aud).includes(config.audience)) return { ok: false, reason: "invalid_token" };
  if (!Number.isFinite(Number(claims?.exp)) || Number(claims.exp) <= now - CLOCK_SKEW_SECONDS) {
    return { ok: false, reason: "invalid_token" };
  }
  if (claims?.nbf != null && Number(claims.nbf) > now + CLOCK_SKEW_SECONDS) {
    return { ok: false, reason: "invalid_token" };
  }
  if (claims?.iat != null && Number(claims.iat) > now + CLOCK_SKEW_SECONDS) {
    return { ok: false, reason: "invalid_token" };
  }

  const scopes = [
    ...String(claims?.scope || "").split(/\s+/),
    ...(Array.isArray(claims?.scp) ? claims.scp.map(String) : typeof claims?.scp === "string" ? claims.scp.split(/\s+/) : []),
  ].filter(Boolean);
  if (config.requiredScope && !scopes.includes(config.requiredScope)) {
    return { ok: false, reason: "insufficient_scope" };
  }
  if (typeof claims?.sub !== "string" || !claims.sub) return { ok: false, reason: "invalid_token" };

  return { ok: true, subject: claims.sub, scopes, issuer: config.issuer, audience: config.audience };
}

export function getMcpOAuthConfig() {
  return requiredEnv();
}
