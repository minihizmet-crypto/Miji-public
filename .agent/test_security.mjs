// Security-gate tests use documentation-only IP ranges and throwaway test credentials.
// Never place real owner IPs, passwords, or production API keys in this file.
process.env.OWNER_IPS = "192.0.2.10";
process.env.OWNER_ONLY = "0";
process.env.OWNER_RATE_PER_MIN = "100000";
process.env.API_KEY_RATE_PER_MIN = "30";
process.env.API_KEYS = "test-api-key-placeholder-not-a-credential";
process.env.ADMIN_PASSWORD = "test-password-placeholder-not-a-credential";

const sec = await import("../api/_security.js");
const store = await import("../api/_store.js");
const { analyze } = await import("../api/_behavior.js");

let pass = 0, fail = 0;
function assert(name, cond, extra = "") {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name} ${extra}`); }
}

function mkReq(ip, { method = "POST", url = "/chatrequest", headers = {}, body = {}, rawBody = "" } = {}) {
  const h = { ...headers, "x-forwarded-for": ip };
  if (rawBody && body.anything === undefined) body = { __raw: true };
  return { method, url, headers: h, body, rawBody };
}
const OWNER = "192.0.2.10"; // RFC 5737 TEST-NET-1
const GUEST = "198.51.100.20"; // RFC 5737 TEST-NET-2
const ATTACKER = "203.0.113.10"; // RFC 5737 TEST-NET-3
const PW = process.env.ADMIN_PASSWORD;
const KEY = process.env.API_KEYS;
const hk = { "x-api-key": KEY };

console.log("1) OWNER → full access, 100 rapid requests, no rate-limit");
let ownerOk = true;
for (let i = 0; i < 100; i++) {
  const r = await sec.gate(mkReq(OWNER, { body: { model: "fast" } }));
  if (!(r.allow && r.owned && r.code === 200)) { ownerOk = false; break; }
}
assert("owner 100x allow=true owned code=200", ownerOk);
const or = await sec.gate(mkReq(OWNER, { body: { model: "fast", x: "A".repeat(5000) } }));
assert("owner no body limit (unlimited)", or.allow && or.owned);

console.log("2) GUEST without api key → 401");
const g1 = await sec.gate(mkReq(GUEST, { body: { model: "fast" } }));
assert("guest no-key → 401", g1.allow === false && g1.code === 401);

console.log("3) GUEST with valid api key → allowed, 31st → 429 (per-key 30/min)");
let allowed = 0, denied429 = false;
for (let i = 0; i < 31; i++) {
  const r = await sec.gate(mkReq(GUEST, { headers: hk, body: { model: "fast" } }));
  if (r.allow && r.keyOk) allowed++;
  if (!r.allow && r.code === 429) denied429 = true;
}
assert("guest+key 30 allowed", allowed === 30);
assert("guest+key 31st → 429", denied429);

console.log("4) GUEST body >1KB → 413 (fresh IP, api key)");
const g6 = await sec.gate(mkReq("203.0.113.11", { headers: hk, body: { model: "fast" }, rawBody: "A".repeat(2000) }));
assert("oversized body → 413", g6.allow === false && g6.code === 413);

console.log("5) Attack pattern → 403, repeated → ban");
const ATT = "foo'); DROP TABLE sites; --";
const a1 = await sec.gate(mkReq(ATTACKER, { url: "/api/execute", headers: { "x-admin": PW }, body: { model: "fast", prompt: ATT } }));
assert("SQLi → 403", !a1.allow && a1.code === 403);
for (let i = 0; i < 6; i++) await sec.gate(mkReq(ATTACKER, { url: "/api/execute", headers: { "x-admin": PW }, body: { prompt: ATT } }));
const banned = await store.isBanned(ATTACKER);
assert("repeated attacks → auto-banned", !!banned);
const a2 = await sec.gate(mkReq(ATTACKER, { headers: { "x-admin": PW }, body: { model: "fast" } }));
assert("banned → 403 even with valid admin", !a2.allow && a2.code === 403 && a2.banned);

console.log("6) admin token session");
const tok = sec.mintAdminToken(GUEST);
assert("minted token verifies", sec.verifyAdminToken(mkReq(GUEST, { headers: { authorization: `Bearer ${tok}` } }), GUEST));
assert("token rejected for other ip", !sec.verifyAdminToken(mkReq(GUEST, { headers: { authorization: `Bearer ${tok}` } }), "203.0.113.12"));

console.log("7) behavior scoring: bot vs human");
const bot = analyze({ samples: Array.from({ length: 20 }, (_, i) => ({ x: 100 + i * 1, y: 50 + i * 1, ts: 1000 + i * 100 })), clicks: [{ x: 400, y: 300 }, { x: 401, y: 301 }, { x: 400, y: 300 }], w: 800, h: 600 });
assert("bot (linear+uniform+center) → suspicious", bot.humanScore < 0.4, `score=${bot.humanScore}`);
const human = analyze({ samples: Array.from({ length: 20 }, (_, i) => ({ x: 100 + Math.random() * 300, y: 60 + Math.random() * 200, ts: 1000 + i * (50 + Math.random() * 200) })), clicks: [{ x: 120, y: 80 }, { x: 640, y: 400 }], w: 800, h: 600 });
assert("human-like → not suspicious", human.humanScore >= 0.4, `score=${human.humanScore}`);

console.log(`\\n== ${pass} pass, ${fail} fail ==`);
process.exit(fail ? 1 : 0);
