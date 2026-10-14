// _store.js — durable/fallback store for bans, risk and audit logs.
// Uses Supabase (via anon REST) when the security tables exist (see supabase/security.sql),
// otherwise degrades to in-memory per-instance. Honest: in-memory is NOT cross-instance durable.
const SB_URL = process.env.VITE_AI_SUPABASE_URL || "";
const SB_ANON = process.env.VITE_AI_SUPABASE_PUBLISHABLE_KEY || "";

// In-memory fallback stores (per instance).
const memBans = new Map();   // ip -> { reason, risk, created }
const memRisks = new Map();  // ip -> { risk, attacks, verdict, updated }
const memLogs = [];          // capped ring buffer

let dbOk = null;
async function dbReady() {
  if (dbOk !== null) return dbOk;
  if (!SB_URL || !SB_ANON) { dbOk = false; return false; }
  try {
    const r = await fetch(`${SB_URL}/rest/v1/security_meta?select=id&limit=1`, {
      headers: { apikey: SB_ANON, Authorization: `Bearer ${SB_ANON}` },
    });
    dbOk = r.ok;
  } catch { dbOk = false; }
  return dbOk;
}
async function sbWrite(table, rows) {
  if (!(await dbReady())) return false;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: { apikey: SB_ANON, Authorization: `Bearer ${SB_ANON}`,
        "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(rows),
    });
    if (!r.ok) console.warn(`[security-store] write failed: ${table} HTTP ${r.status}`);
    return r.ok;
  } catch {
    console.warn(`[security-store] write failed: ${table} network error`);
    return false;
  }
}
async function sbRead(table, q) {
  if (!(await dbReady())) return null;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/${table}?${q}`, {
      headers: { apikey: SB_ANON, Authorization: `Bearer ${SB_ANON}` },
    });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}
async function sbDelete(table, q) {
  if (!(await dbReady())) return false;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/${table}?${q}`, {
      method: "DELETE",
      headers: { apikey: SB_ANON, Authorization: `Bearer ${SB_ANON}` },
    });
    if (!r.ok) console.warn(`[security-store] delete failed: ${table} HTTP ${r.status}`);
    return r.ok;
  } catch {
    console.warn(`[security-store] delete failed: ${table} network error`);
    return false;
  }
}

function pushLog(entry) {
  const e = { ...entry, ts: entry.ts || Date.now() };
  memLogs.push(e);
  if (memLogs.length > 500) memLogs.splice(0, memLogs.length - 500);
  return e;
}

export async function recordBan(ip, reason, risk) {
  memBans.set(ip, { reason, risk, created: Date.now() });
  pushLog({ ip, event: "ban", detail: reason });
  await sbWrite("ip_bans", [{ ip, reason, risk_score: risk || 0 }]);
}
export async function unbanIp(ip) {
  memBans.delete(ip);
  pushLog({ ip, event: "unban", detail: "manual" });
  await sbDelete("ip_bans", `ip=eq.${encodeURIComponent(ip)}`);
}
export async function isBanned(ip) {
  if (memBans.has(ip)) return memBans.get(ip);
  const rows = await sbRead("ip_bans", `ip=eq.${encodeURIComponent(ip)}`);
  return rows && rows.length ? { reason: rows[0].reason, risk: rows[0].risk_score } : null;
}
export async function recordRisk(ip, delta, verdict) {
  const cur = memRisks.get(ip) || { risk: 0, attacks: 0, verdict: "ok", updated: Date.now() };
  cur.risk += delta; cur.attacks += 1; cur.verdict = verdict || cur.verdict; cur.updated = Date.now();
  memRisks.set(ip, cur);
  await sbWrite("device_risks", [{ ip, risk: cur.risk, attacks: cur.attacks, verdict: cur.verdict }]);
  return cur;
}
export async function riskOf(ip) { return memRisks.get(ip) || (await sbRead("device_risks", `ip=eq.${encodeURIComponent(ip)}`))?.[0] || null; }
export async function audit(ip, event, detail, level) {
  pushLog({ ip, event, detail, level: level || "info" });
  await sbWrite("security_logs", [{ ip, event, detail, level: level || "info" }]);
}
export async function listBans() {
  const db = await sbRead("ip_bans", "select=*");
  const merged = new Map(memBans);
  if (Array.isArray(db)) for (const r of db) if (!merged.has(r.ip)) merged.set(r.ip, { reason: r.reason, risk: r.risk_score, created: Date.parse(r.created_at || 0) });
  return [...merged.entries()].map(([ip, v]) => ({ ip, ...v }));
}
export async function listRisks(limit = 100) {
  const db = await sbRead("device_risks", `select=*&order=risk.desc&limit=${limit}`);
  const merged = new Map(memRisks);
  if (Array.isArray(db)) for (const r of db) if (!merged.has(r.ip)) merged.set(r.ip, { risk: r.risk, attacks: r.attacks, verdict: r.verdict });
  return [...merged.entries()].map(([ip, v]) => ({ ip, ...v })).sort((a, b) => (b.risk || 0) - (a.risk || 0)).slice(0, limit);
}
export function listLogs(limit = 200) { return memLogs.slice(-limit).reverse(); }
