const TURSO_API = "https://api.turso.tech";
const DATABASE_NAME = "miniai-chat-history";

let cachedDatabase = null;
let cachedAuthToken = null;
let schemaReady = false;

function json(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").json(body);
}

function getOwnerId(req) {
  const raw = typeof req.body?.ownerId === "string" ? req.body.ownerId : new URL(req.url, "http://localhost").searchParams.get("ownerId");
  if (!raw || !/^[A-Za-z0-9._:@-]{8,180}$/.test(raw)) return null;
  return raw;
}

async function platform(path, options = {}) {
  const token = process.env.TURSO_PLATFORM_TOKEN || process.env.TURSO_AUTH_TOKEN;
  if (!token) throw new Error("Turso platform token is not configured.");
  const response = await fetch(`${TURSO_API}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(12000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || data?.message || `Turso Platform API ${response.status}`);
  return data;
}

async function ensureDatabase() {
  if (cachedDatabase && cachedAuthToken) return { database: cachedDatabase, token: cachedAuthToken };

  const directUrl = process.env.TURSO_DATABASE_URL;
  const directToken = process.env.TURSO_DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN;
  if (directUrl && directToken) {
    cachedDatabase = directUrl;
    cachedAuthToken = directToken;
    return { database: cachedDatabase, token: cachedAuthToken };
  }

  const organizations = await platform("/v1/organizations");
  const list = Array.isArray(organizations) ? organizations : (organizations?.organizations || []);
  if (!list.length) throw new Error("Turso hesabında erişilebilir bir organizasyon bulunamadı.");

  // Token payload'ındaki org_id varsa, API yanıtındaki id ile eşleştir; yoksa ilk erişilebilir hesabı kullan.
  let organization = list[0];
  try {
    const token = process.env.TURSO_PLATFORM_TOKEN || process.env.TURSO_AUTH_TOKEN;
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    organization = list.find((item) => String(item.id ?? item.organization_id ?? "") === String(payload.org_id)) || organization;
  } catch {}
  const slug = organization.slug || organization.name;
  if (!slug) throw new Error("Turso organizasyon adı bulunamadı.");

  let databases = await platform(`/v1/organizations/${encodeURIComponent(slug)}/databases`);
  let dbs = Array.isArray(databases) ? databases : (databases?.databases || []);
  let db = dbs.find((item) => item.name === DATABASE_NAME);

  if (!db) {
    const created = await platform(`/v1/organizations/${encodeURIComponent(slug)}/databases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: DATABASE_NAME, group: "default" }),
    });
    db = created?.database || created;
  }

  const hostname = db?.hostname || db?.url || db?.database?.hostname;
  if (!hostname) throw new Error("Turso veritabanı adresi oluşturuldu ancak hostname alınamadı.");
  cachedDatabase = /^https?:\/\//i.test(hostname) ? hostname.replace(/\/$/, "") : `https://${hostname}`;

  const tokenData = await platform(`/v1/organizations/${encodeURIComponent(slug)}/databases/${encodeURIComponent(DATABASE_NAME)}/auth/tokens`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expiration: "30d" }),
  });
  cachedAuthToken = tokenData?.jwt || tokenData?.token || tokenData?.value;
  if (!cachedAuthToken) throw new Error("Turso veritabanı erişim tokenı alınamadı.");

  return { database: cachedDatabase, token: cachedAuthToken };
}

async function pipeline(requests) {
  const { database, token } = await ensureDatabase();
  const endpoint = `${database.replace(/\/$/, "")}/v2/pipeline`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ requests }),
    signal: AbortSignal.timeout(12000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || `Turso database ${response.status}`);
  return data;
}

function exec(sql, args = []) {
  return { type: "execute", stmt: { sql, args } };
}

async function ensureSchema() {
  if (schemaReady) return;
  await pipeline([
    exec(`CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    exec("CREATE INDEX IF NOT EXISTS idx_chats_owner_updated ON chats(owner_id, updated_at DESC)"),
  ]);
  schemaReady = true;
}

function rowsFromResult(data) {
  const result = data?.results?.[0]?.response?.result;
  const cols = result?.cols || [];
  return (result?.rows || []).map((row) => Object.fromEntries(cols.map((col, i) => [col.name, row[i]?.value ?? row[i]])));
}

export default async function handler(req, res) {
  try {
    const ownerId = getOwnerId(req);
    if (!ownerId) return json(res, 400, { error: "Geçerli bir sohbet sahibi kimliği gerekli." });
    await ensureSchema();

    if (req.method === "GET") {
      const data = await pipeline([exec(
        "SELECT id, title, payload, created_at, updated_at FROM chats WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 50",
        [ownerId]
      )]);
      const chats = rowsFromResult(data).map((row) => {
        try { return JSON.parse(row.payload); } catch { return null; }
      }).filter(Boolean);
      return json(res, 200, { chats });
    }

    if (req.method === "POST") {
      const chat = req.body?.chat;
      if (!chat || typeof chat !== "object" || typeof chat.id !== "string") {
        return json(res, 400, { error: "Geçerli bir sohbet kaydı gerekli." });
      }
      const payload = JSON.stringify(chat);
      if (payload.length > 900_000) return json(res, 413, { error: "Sohbet kaydı çok büyük." });
      const title = String(chat.prompt || chat.title || "Yeni Sohbet").slice(0, 160);
      const createdAt = String(chat.created_at || new Date().toISOString());
      const updatedAt = String(chat.updated_at || new Date().toISOString());
      await pipeline([exec(
        `INSERT INTO chats(id, owner_id, title, payload, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET title=excluded.title, payload=excluded.payload, updated_at=excluded.updated_at`,
        [chat.id, ownerId, title, payload, createdAt, updatedAt]
      )]);
      return json(res, 200, { ok: true });
    }

    if (req.method === "DELETE") {
      const url = new URL(req.url, "http://localhost");
      if (url.searchParams.get("all") === "1") {
        await pipeline([exec("DELETE FROM chats WHERE owner_id = ?", [ownerId])]);
      } else {
        const id = url.searchParams.get("id");
        if (!id) return json(res, 400, { error: "Sohbet id gerekli." });
        await pipeline([exec("DELETE FROM chats WHERE owner_id = ? AND id = ?", [ownerId, id])]);
      }
      return json(res, 200, { ok: true });
    }

    res.setHeader("Allow", "GET, POST, DELETE");
    return json(res, 405, { error: "Method not allowed" });
  } catch (error) {
    console.error("Turso chat history error:", error);
    return json(res, 500, { error: "Sohbet geçmişi servisi şu anda kullanılamıyor." });
  }
}
