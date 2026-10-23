const API = "https://api.turso.tech";
const DB = "miniai-chat-history";
let dbUrl;
let dbToken;

const out = (res, status, body) => res.status(status).json(body);
const owner = (req) => {
  const u = new URL(req.url, "http://localhost");
  const id = req.body?.ownerId || u.searchParams.get("ownerId");
  return typeof id === "string" && /^[A-Za-z0-9._:@-]{8,180}$/.test(id) ? id : null;
};

async function turso(path, init = {}) {
  const token = process.env.TURSO_PLATFORM_TOKEN;
  if (!token) throw new Error("TURSO_PLATFORM_TOKEN missing");
  const r = await fetch(API + path, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...(init.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data?.error || `Turso API ${r.status}`);
  return data;
}

async function connect() {
  if (dbUrl && dbToken) return;
  const orgs = await turso("/v1/organizations");
  const list = Array.isArray(orgs) ? orgs : orgs.organizations || [];
  if (!list.length) throw new Error("No Turso organization");
  const org = list[0];
  const slug = org.slug || org.name;
  const data = await turso(`/v1/organizations/${encodeURIComponent(slug)}/databases`);
  let db = (data.databases || []).find((x) => x.name === DB);
  if (!db) {
    const made = await turso(`/v1/organizations/${encodeURIComponent(slug)}/databases`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: DB, group: "default" })
    });
    db = made.database || made;
  }
  const host = db.hostname || db.url;
  if (!host) throw new Error("Turso database hostname missing");
  dbUrl = /^https?:\/\//.test(host) ? host : `https://${host}`;
  const tok = await turso(`/v1/organizations/${encodeURIComponent(slug)}/databases/${encodeURIComponent(DB)}/auth/tokens`, { method: "POST" });
  dbToken = tok.jwt || tok.token || tok.value;
  if (!dbToken) throw new Error("Turso database token missing");
}

async function sql(requests) {
  await connect();
  const r = await fetch(dbUrl.replace(/\/$/, "") + "/v2/pipeline", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${dbToken}` },
    body: JSON.stringify({ requests })
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data?.error || `Turso DB ${r.status}`);
  return data;
}
const exec = (sql, args = []) => ({ type: "execute", stmt: { sql, args } });

async function schema() {
  await sql([exec("CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, title TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)"), exec("CREATE INDEX IF NOT EXISTS chats_owner_updated ON chats(owner_id, updated_at DESC)")]);
}

export default async function handler(req, res) {
  try {
    const id = owner(req);
    if (!id) return out(res, 400, { error: "ownerId required" });
    await schema();
    if (req.method === "GET") {
      const d = await sql([exec("SELECT payload FROM chats WHERE owner_id=? ORDER BY updated_at DESC LIMIT 50", [id])]);
      const result = d.results?.[0]?.response?.result;
      const rows = result?.rows || [];
      return out(res, 200, { chats: rows.map((r) => { try { return JSON.parse(r[0].value ?? r[0]); } catch { return null; } }).filter(Boolean) });
    }
    if (req.method === "POST") {
      const chats = Array.isArray(req.body?.chats) ? req.body.chats.slice(0, 50) : [req.body?.chat];
      const requests = [exec("DELETE FROM chats WHERE owner_id=?", [id])];
      for (const chat of chats) {
        if (!chat?.id) continue;
        const payload = JSON.stringify(chat);
        if (payload.length > 900000) continue;
        requests.push(exec("INSERT INTO chats(id,owner_id,title,payload,created_at,updated_at) VALUES(?,?,?,?,?,?)", [chat.id, id, String(chat.prompt || chat.title || "Yeni Sohbet").slice(0,160), payload, String(chat.created_at || new Date().toISOString()), String(chat.updated_at || new Date().toISOString())]));
      }
      await sql(requests);
      return out(res, 200, { ok: true });
    }
    if (req.method === "DELETE") {
      const u = new URL(req.url, "http://localhost");
      await sql([exec(u.searchParams.get("all") === "1" ? "DELETE FROM chats WHERE owner_id=?" : "DELETE FROM chats WHERE owner_id=? AND id=?", u.searchParams.get("all") === "1" ? [id] : [id, u.searchParams.get("id")])]);
      return out(res, 200, { ok: true });
    }
    return out(res, 405, { error: "Method not allowed" });
  } catch (e) {
    console.error("Turso history:", e);
    return out(res, 500, { error: "Turso sohbet geçmişi kullanılamıyor" });
  }
}
