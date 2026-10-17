// _security.js — production-grade request security gate for Vercel serverless.
// Owner IPs are configured explicitly in Vercel environment variables. Other requests follow the configured API-key policy.
// Detects attacks, scores risk, auto-bans suspicious entities, and audits everything.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import * as store from "./_store.js";

// ---- Config (env-overridable) ----
// Never grant owner bypass to a hard-coded IP. Configure OWNER_IPS explicitly in Vercel.
const OWNER_IPS = new Set((process.env.OWNER_IPS || "").split(",").map((s) => s.trim()).filter(Boolean));
// Gizli değerler YALNIZCA ortam değişkenlerinden gelir; kod içi varsayılan yoktur.
// (Eskiden burada gömülü duran yönetici şifresi/API anahtarı ifşa olmuş sayılır ve yenilenmelidir.)
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || process.env.ADMIN_SECRET_CODE || "");
// Raw 32-byte digest used for BOTH constant-time password compare and HMAC session signing.
// Env tanımlı değilse admin yolu tamamen kapalıdır (fail-closed).
const ADMIN_HASH = process.env.ADMIN_PASSWORD_HASH
  ? Buffer.from(String(process.env.ADMIN_PASSWORD_HASH), "hex")
  : ADMIN_PASSWORD
    ? createHash("sha256").update(ADMIN_PASSWORD).digest()
    : null;
if (!ADMIN_HASH) console.warn("[security] ADMIN_PASSWORD/ADMIN_PASSWORD_HASH tanimli degil - yonetici girisi kapali.");

const GUEST_RATE_MIN = Number(process.env.GUEST_RATE_PER_MIN || 3);
const CLI_RATE_MIN = Number(process.env.CLI_RATE_PER_MIN || 40);
const CLI_MAX_BODY = Number(process.env.CLI_MAX_BODY_BYTES || 1024 * 1024);
const GUEST_MAX_BODY = Number(process.env.GUEST_MAX_BODY_BYTES || 1024);
const OWNER_RATE_MIN = Number(process.env.OWNER_RATE_PER_MIN || 100000);
// CLOSED mode: only owner IPs are ever allowed; every other request is scored and auto-banned.
// Set OWNER_ONLY=0 to fall back to the API-key mode (owner + key-rate-limited guests).
const OWNER_ONLY = (process.env.OWNER_ONLY || "1") !== "0";
const BAN_RISK_THRESHOLD = Number(process.env.BAN_RISK_THRESHOLD || 5);
const WINDOW_MS = 60_000;

// ---- API key auth: every non-owner request must carry a valid key (x-api-key or Bearer) ----
const API_KEYS = (process.env.API_KEYS || "").split(",").map((s) => s.trim()).filter(Boolean);
const API_KEY_RATE_MIN = Number(process.env.API_KEY_RATE_PER_MIN || 30);
const KEY_MAX_BODY = Number(process.env.KEY_MAX_BODY_BYTES || GUEST_MAX_BODY);
function apiKeyOk(req) {
  let k = String(req.headers?.["x-api-key"] || "").trim();
  if (!k) {
    const a = String(req.headers?.["authorization"] || "");
    if (a.toLowerCase().startsWith("bearer ")) k = a.slice(7).trim();
  }
  if (!k) return false;
  for (const cand of API_KEYS) {
    const A = Buffer.from(cand); const B = Buffer.from(k);
    if (A.length === B.length && timingSafeEqual(A, B)) return k;
  }
  return false;
}

// ---- Crypto helpers ----
function sha256(s) { return createHash("sha256").update(String(s)).digest(); }
function hex(x) { return Buffer.from(x).toString("hex"); }
function hexDigest(buf) { return Buffer.from(buf).toString("hex"); }
function safeEqualBuff(a, b) {
  const A = Buffer.isBuffer(a) ? a : Buffer.from(String(a));
  const B = Buffer.isBuffer(b) ? b : Buffer.from(String(b));
  return A.length === B.length && timingSafeEqual(A, B);
}
function hmac(key, msg) { return createHmac("sha256", key).update(msg).digest(); }

// ---- Client IP (Vercel pins the real client IP into X-Forwarded-For; first hop is trusted) ----
export function getClientIp(req) {
  return String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim().slice(0, 64) || "unknown";
}

// ---- Admin authentication: header x-admin:<password> OR bearer session token ----
function day() { return Math.floor(Date.now() / 86_400_000); }
export function mintAdminToken(ip) { return ADMIN_HASH ? `${ip}.${day()}.${hex(hmac(ADMIN_HASH, `${ip}:${day()}`))}` : ""; }
export function verifyAdminToken(req, ip) {
  if (!ADMIN_HASH) return false;
  const auth = String(req.headers?.["authorization"] || "");
  if (!auth.toLowerCase().startsWith("bearer ")) return false;
  const tok = auth.slice(7).trim();
  for (const d of [day(), day() - 1]) {
    const expect = `${ip}.${d}.${hex(hmac(ADMIN_HASH, `${ip}:${d}`))}`;
    if (safeEqualBuff(tok, expect)) return true;
  }
  return false;
}
export function checkAdmin(req, ip) {
  if (!ADMIN_HASH) return false;
  const pw = req.headers?.["x-admin"] || req.body?.adminPassword || req.body?.password;
  if (typeof pw === "string" && pw && safeEqualBuff(sha256(pw), ADMIN_HASH)) return true;
  return verifyAdminToken(req, ip);
}

// ---- In-memory rate buckets (per instance; honest: not cross-instance global yet) ----
const buckets = new Map();
function rlOk(key, limit) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.winStart > WINDOW_MS) { buckets.set(key, { winStart: now, count: 1 }); }
  else if (b.count >= limit) return false;
  else b.count += 1;
  if (buckets.size > 5000) { const cut = now - WINDOW_MS; for (const [k, v] of buckets) if (v.winStart < cut) buckets.delete(k); }
  return true;
}

// ---- Attack pattern detection (SQLi, XSS, traversal, injection) ----
const ATTACK_RE = /(union\s+(all\s+)?select|\bdrop\s+(table|database|schema|column)|\binformation_schema\b|pg_catalog|sqlite_master|\bexec\s*\(|['"]\s*--|;\s*--|xp_cmdshell|pg_sleep|sleep\s*\(\s*\d{3,}|\bor\b\s+\d+\s*=\s*\d+|[/][*][*][/]|<\/script|\bon\w+\s*=|javascript:|data:\s*text[/]html|eval\s*\(|\binput\b[^<]*autofocus|\.\.[/\\]|(\$|%24)\{|\btry\s*\{|\bWAITFOR\b|@@version|into[\s]*(out)?file\b|load_file\s*\(|benchmark\s*\(|char\s*\(|\.\.[%][0-9a-f]{2})/i;
// Kullanıcı serbest metni taşıyan sohbet uç noktalarında GÖVDE taranmaz: "2 or 3 = 3" gibi
// sıradan cümleler geniş kalıplara takılıp risk biriktirip meşru kullanıcıyı banlardı
// (kendi kendine DoS). Sohbette yalnızca URL ve başlıklar taranır; yürütme yüzeyleri için
// gövde taraması sürer.
const CHAT_BODY_PATHS = /\/api\/(chat|mobile-chat|agent|mobile-search)\b/;
function attackDetect(req) {
  const chatBody = CHAT_BODY_PATHS.test(String(req.url || ""));
  const s = [req.url, req.method].join(" ") + " " +
    JSON.stringify(req.headers) + (chatBody ? "" : " " + JSON.stringify(req.body || {}));
  return ATTACK_RE.test(s.toLowerCase());
}

// ---- raw body size ----
function rawBodySize(req) {
  const raw = req?.rawBody;
  if (typeof raw === "string") return Buffer.byteLength(raw);
  if (Buffer.isBuffer(raw)) return raw.length;
  const len = Number(req?.headers?.["content-length"]);
  return Number.isFinite(len) && len > 0 ? len : 0;
}

// ---- Main gate ----
export async function gate(req) {
  const ip = getClientIp(req);
  const banned = await store.isBanned(ip);
  if (banned) return { allow: false, code: 403, message: "Access denied.", ip, owned: false, adminOk: false, banned: true };

  const owned = OWNER_IPS.has(ip);
  // Owner IP sohbet için sınırsız erişim alır (attack scan / rate / body limitleri atlanır),
  // ama YÖNETİCİ hakları (adminOk) artık yönetici şifresi ya da imzalı token gerektirir:
  // taklit edilebilir bir başlık (X-Forwarded-For) tek başına yönetici yetkisi vermemeli.
  if (owned) {
    rlOk(`ip:${ip}`, OWNER_RATE_MIN);
    const adminOk = checkAdmin(req, ip);
    await store.audit(ip, "access", adminOk ? "owner+admin granted" : "owner granted", "info");
    return { allow: true, code: 200, message: "", ip, owned: true, adminOk, rateLimit: OWNER_RATE_MIN };
  }

  // Mini CLI istemcisi: sahip olmayan kullanıcılar da kullanabilir; IP başına hız sınırı + geniş gövde limiti.
  if (String(req.headers?.["x-miniai-client"] || "").toLowerCase() === "cli") {
    if (!rlOk(`cli:${ip}`, CLI_RATE_MIN)) return { allow: false, code: 429, message: "Çok fazla istek. Biraz bekleyip tekrar dene.", ip, owned: false, cli: true, retryAfter: 60 };
    if (rawBodySize(req) > CLI_MAX_BODY) return { allow: false, code: 413, message: "İstek çok büyük.", ip, owned: false, cli: true };
    return { allow: true, code: 200, message: "", ip, owned: false, cli: true, rateLimit: CLI_RATE_MIN };
  }

  // CLOSED policy: the API is shut to everyone except owner IPs. Any non-owner request is
  // treated as hostile: scored (risk+2), logged, and auto-banned once risk >= threshold.
  if (OWNER_ONLY) {
    const r = await store.recordRisk(ip, 2, "unauthorized");
    await store.audit(ip, "denied", "system closed to non-owner", "warn");
    if (r.risk >= BAN_RISK_THRESHOLD) {
      await store.recordBan(ip, "unauthorized-mass", r.risk);
      await store.audit(ip, "ban", "auto ban (closed policy)");
      return { allow: false, code: 403, message: "Access denied.", ip, owned: false, adminOk: false, banned: true };
    }
    return { allow: false, code: 403, message: "Access denied.", ip, owned: false, adminOk: false };
  }

  if (attackDetect(req)) {
    const r = await store.recordRisk(ip, 3, "attack");
    await store.audit(ip, "attack-signature", "suspected SQLi/XSS/injection", "warn");
    if (r.risk >= BAN_RISK_THRESHOLD) { await store.recordBan(ip, "attack-verdict", r.risk); return { allow: false, code: 403, message: "Access denied.", ip, owned: false, adminOk: false, banned: true }; }
    return { allow: false, code: 403, message: "Request rejected.", ip, owned: false, adminOk: false };
  }

  const key = apiKeyOk(req);
  if (!key) { await store.audit(ip, "denied", "api key required", "warn"); return { allow: false, code: 401, message: "A valid API key is required.", ip, owned: false, keyOk: false }; }

  if (rawBodySize(req) > KEY_MAX_BODY) { await store.audit(ip, "oversize", `>${KEY_MAX_BODY}B`, "warn"); return { allow: false, code: 413, message: `Body too large (>${Math.round(KEY_MAX_BODY / 1024)} KB).`, ip, owned: false, keyOk: true }; }

  if (!rlOk(`key:${key}`, API_KEY_RATE_MIN)) { await store.recordRisk(ip, 1, "rate"); await store.audit(ip, "rate-limit", `api-key >${API_KEY_RATE_MIN}/min`, "warn"); return { allow: false, code: 429, message: "Rate limit exceeded.", ip, owned: false, keyOk: true, retryAfter: 60 }; }

  await store.audit(ip, "access", "authorized api-key", "info");
  return { allow: true, code: 200, message: "", ip, owned: false, keyOk: true, rateLimit: API_KEY_RATE_MIN };
}

// ---- Public API for endpoints ----
export const securityAdmin = { ban: store.recordBan, unban: unbanSafe, bans: store.listBans, risks: store.listRisks, logs: store.listLogs, threshold: BAN_RISK_THRESHOLD };
async function unbanSafe(ip, by) { await store.unbanIp(ip); await store.audit(String(by || "admin"), "unban", `removed ban on ${ip}`); }
export { OWNER_IPS, BAN_RISK_THRESHOLD, GUEST_RATE_MIN, GUEST_MAX_BODY, KEY_MAX_BODY, API_KEYS, API_KEY_RATE_MIN, OWNER_ONLY, rawBodySize };
