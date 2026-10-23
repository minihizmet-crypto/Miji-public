const API = "https://api.turso.tech";
const DB = "miniai-chat-history";
let dbUrl = null;
let dbToken = null;

const send = (res, status, body) => res.status(status).json(body);
const pick = (object, ...keys) => keys.map((key) => object?.[key]).find((value) => value !== undefined && value !== null && value !== "");
const list = (object, ...keys) => {
  const value = pick(object, ...keys);
  return Array.isArray(value) ? value : [];
};
function owner(req) {
  const url = new URL(req.url, "http://localhost");
  const value = req.body?.ownerId || url.searchParams.get("ownerId");
  return typeof value === "string" && /^[A-Za-z0-9._:@-]{8,180}$/.test(value) ? value : null;
}
async function api(path, init = {}) {
  const platformToken = process.env.TURSO_PLATFORM_TOKEN;
  if (!platformToken) throw new Error("TURSO_PLATFORM_TOKEN missing");
  const response = await fetch(API + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${platformToken}`,
      Accept: "application/json",
      ...(init.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(pick(data, "error", "message", "Error", "Message") || `Turso Platform API ${response.status}`);
  }
  return data;
}
async function connect() {
  if (dbUrl && dbToken) return;
  const orgResponse = await api("/v1/organizations");
  const organizations = Array.isArray(orgResponse)
    ? orgResponse
    : list(orgResponse, "organizations", "Organizations", "data");
  if (!organizations.length) throw new Error("No Turso organization is available");
  const organization = organizations[0];
  const slug = pick(organization, "slug", "Slug", "name", "Name");
  if (!slug) throw new Error("Turso organization slug missing");
  const base = `/v1/organizations/${encodeURIComponent(slug)}`;

  let groupsResponse = await api(`${base}/groups`);
  let groups = list(groupsResponse, "groups", "Groups", "data");
  if (!groups.length) {
    try {
      await api(`${base}/groups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "default", location: "aws-us-east-1" }),
      });
    } catch (error) {
      const refreshed = await api(`${base}/groups`);
      if (!list(refreshed, "groups", "Groups", "data").length) throw error;
    }
    groupsResponse = await api(`${base}/groups`);
    groups = list(groupsResponse, "groups", "Groups", "data");
  }
  if (!groups.length) throw new Error("Turso group creation failed");
  const group = pick(groups[0], "name", "Name") || "default";

  const findDatabase = async () => {
    const response = await api(`${base}/databases`);
    const databases = list(response, "databases", "Databases", "data");
    return databases.find((item) => pick(item, "name", "Name") === DB) || null;
  };
  let database = await findDatabase();
  if (!database) {
    try {
      const created = await api(`${base}/databases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: DB, group }),
      });
      database = pick(created, "database", "Database") || created;
    } catch (error) {
      // Concurrent cold starts can race to create the same database.
      database = await findDatabase();
      if (!database) throw error;
    }
  }
  let hostname = pick(database, "hostname", "Hostname", "url", "Url");
  if (!hostname) {
    database = await findDatabase();
    hostname = pick(database, "hostname", "Hostname", "url", "Url");
  }
  if (!hostname) throw new Error("Turso database hostname missing");
  dbUrl = /^https?:\/\//.test(hostname) ? hostname : `https://${hostname}`;

  const tokenResponse = await api(
    `${base}/databases/${encodeURIComponent(DB)}/auth/tokens`,
    { method: "POST" }
  );
  dbToken = pick(tokenResponse, "jwt", "JWT", "token", "Token", "value");
  if (!dbToken) throw new Error("Turso database auth token missing");
}
async function sql(requests) {
  await connect();
  const response = await fetch(dbUrl.replace(/\/$/, "") + "/v2/pipeline", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${dbToken}`,
    },
    body: JSON.stringify({ requests }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(pick(data, "error", "message") || `Turso database ${response.status}`);
  const failed = data.results?.find((result) => result.type === "error" || result.error);
  if (failed) throw new Error(failed.error?.message || failed.error || "Turso SQL request failed");
  return data;
}
const encodeValue = (value) => {
  if (value === null || value === undefined) return { type: "null" };
  if (typeof value === "boolean") return { type: "integer", value: value ? "1" : "0" };
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? { type: "integer", value: String(value) }
      : { type: "float", value };
  }
  return { type: "text", value: String(value) };
};
const statement = (sqlText, args = []) => ({
  type: "execute",
  stmt: { sql: sqlText, args: args.map(encodeValue) },
});
async function ensureSchema() {
  await sql([
    statement("CREATE TABLE IF NOT EXISTS chats (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, title TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)"),
    statement("CREATE INDEX IF NOT EXISTS chats_owner_updated ON chats(owner_id, updated_at DESC)"),
  ]);
}
export default async function handler(req, res) {
  try {
    const ownerId = owner(req);
    if (!ownerId) return send(res, 400, { error: "ownerId required" });
    if (!["GET", "POST", "DELETE"].includes(req.method)) return send(res, 405, { error: "Method not allowed" });
    await ensureSchema();

    if (req.method === "GET") {
      const result = await sql([
        statement("SELECT payload FROM chats WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 50", [ownerId]),
      ]);
      const rows = result.results?.[0]?.response?.result?.rows || [];
      const chats = rows.map((row) => {
        const cell = row[0];
        const value = cell && typeof cell === "object" && "value" in cell ? cell.value : cell;
        try { return JSON.parse(value); } catch { return null; }
      }).filter(Boolean);
      return send(res, 200, { chats });
    }

    if (req.method === "POST") {
      const incoming = Array.isArray(req.body?.chats) ? req.body.chats : (req.body?.chat ? [req.body.chat] : []);
      const chats = incoming.slice(0, 50).filter((chat) => chat && typeof chat.id === "string");
      const requests = [statement("DELETE FROM chats WHERE owner_id = ?", [ownerId])];
      for (const chat of chats) {
        const payload = JSON.stringify(chat);
        if (payload.length > 900000) continue;
        requests.push(statement(
          "INSERT INTO chats (id, owner_id, title, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
          [chat.id, ownerId, String(chat.prompt || chat.title || "Yeni Sohbet").slice(0, 160), payload,
            String(chat.created_at || new Date().toISOString()), String(chat.updated_at || new Date().toISOString())]
        ));
      }
      await sql(requests);
      return send(res, 200, { ok: true, saved: chats.length });
    }

    const url = new URL(req.url, "http://localhost");
    const all = url.searchParams.get("all") === "1";
    const id = url.searchParams.get("id");
    if (all) await sql([statement("DELETE FROM chats WHERE owner_id = ?", [ownerId])]);
    else if (id) await sql([statement("DELETE FROM chats WHERE owner_id = ? AND id = ?", [ownerId, id])]);
    else return send(res, 400, { error: "id or all=1 required" });
    return send(res, 200, { ok: true });
  } catch (error) {
    console.error("Turso history:", error);
    return send(res, 500, { error: "Turso sohbet geçmişi kullanılamıyor" });
  }
}
