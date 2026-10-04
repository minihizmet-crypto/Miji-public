// Closed-mode (OWNER_ONLY=1) tests: only owner IP is allowed; everyone else 403 then auto-ban.
import * as sec from "../api/_security.js";
import * as store from "../api/_store.js";

let pass = 0, fail = 0;
function assert(name, cond, extra = "") {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name} ${extra}`); }
}
function mkReq(ip, { method = "POST", headers = {}, body = {}, rawBody = "" } = {}) {
  const h = { ...headers, "x-forwarded-for": ip };
  return { method, url: "/chatrequest", headers: h, body, rawBody };
}
const OWNER = "84.51.9.83";
const KEY = "mk_6LVtmuCgD9YiGG_PSw_VGw";
const hk = { "x-api-key": KEY };

console.log("1) owner still unlimited");
let ok = true;
for (let i = 0; i < 60; i++) { const r = await sec.gate(mkReq(OWNER, { body: { model: "fast" } })); if (!(r.allow && r.owned)) { ok = false; break; } }
assert("owner 60x allow", ok);

console.log("2) CLOSED: everyone else denied even with valid key");
const gNoKey = await sec.gate(mkReq("5.5.5.5", { body: { model: "fast" } }));
assert("guest no-key → 403", !gNoKey.allow && gNoKey.code === 403);
const gKey = await sec.gate(mkReq("6.6.6.6", { headers: hk, body: { model: "fast" } }));
assert("guest WITH valid key → still 403 (closed)", !gKey.allow && gKey.code === 403);

console.log("3) repeated unauthorized → auto-ban");
const bad = "7.7.7.7";
for (let i = 0; i < 3; i++) await sec.gate(mkReq(bad, { headers: hk, body: { model: "fast" } }));
const banned = await store.isBanned(bad);
assert("3 unauthorized attempts → auto-banned", !!banned);
const afterBan = await sec.gate(mkReq(bad, { headers: hk, body: { model: "fast" } }));
assert("banned still denied 403", !afterBan.allow && afterBan.code === 403 && afterBan.banned);

console.log("4) CLOSED: internal security endpoints owner-only");
assert("OWNER_ONLY=true", sec.OWNER_ONLY === true);

console.log(`\n== ${pass} pass, ${fail} fail ==`);
process.exit(fail ? 1 : 0);
