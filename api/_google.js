// Mini — Google bağlayıcısı (Gmail / Drive). Yönlendirme: POST /api/youtube-search { route: "google-…" }
// (Vercel Hobby 12 işlev sınırı için youtube-search içinde çalışır.)
// İstemci gizli anahtarı yalnızca sunucuda. Yenileme jetonu AES-GCM ile mühürlenip tarayıcıya "sealed" olarak verilir.
const TOKEN_URI = "https://oauth2.googleapis.com/token";
const REDIRECT = "https://miniai-eta.vercel.app"; // Google Cloud'da kayıtlı tek yönlendirme adresi
const hits = new Map();
const ip = (req) => String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
function allowed(k) {
  const now = Date.now();
  const a = (hits.get(k) || []).filter((t) => now - t < 60_000);
  if (a.length >= 20) { hits.set(k, a); return false; }
  a.push(now); hits.set(k, a); return true;
}
async function sealKey(usage) {
  const raw = new TextEncoder().encode(String(process.env.GOOGLE_SEAL_KEY || ""));
  if (raw.length < 16) throw new Error("GOOGLE_SEAL_KEY eksik");
  return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", raw), "AES-GCM", false, usage);
}
async function seal(obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await sealKey(["encrypt"]), new TextEncoder().encode(JSON.stringify(obj))));
  return Buffer.concat([Buffer.from(iv), Buffer.from(ct)]).toString("base64url");
}
async function unseal(s) {
  const buf = Buffer.from(String(s), "base64url");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.subarray(0, 12) }, await sealKey(["decrypt"]), buf.subarray(12));
  return JSON.parse(new TextDecoder().decode(pt));
}
const form = (o) => new URLSearchParams(o);
async function tokenCall(params) {
  const r = await fetch(TOKEN_URI, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ client_id: process.env.GOOGLE_CLIENT_ID || "", client_secret: process.env.GOOGLE_CLIENT_SECRET || "", ...params }), signal: AbortSignal.timeout(15000) });
  return { ok: r.ok, j: await r.json().catch(() => ({})) };
}

export async function googleRoute(req, res) {
  if (!allowed(ip(req))) return res.status(429).json({ error: "Çok fazla istek. Biraz bekle." });
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return res.status(503).json({ error: "Google bağlayıcısı sunucuda ayarlı değil." });
  const b = req.body || {};
  try {
    if (b.route === "google-exchange") {
      const code = String(b.code || "");
      if (!code || code.length > 600) return res.status(400).json({ error: "Geçersiz kod." });
      const { ok, j } = await tokenCall({ code, redirect_uri: REDIRECT, grant_type: "authorization_code" });
      if (!ok || !j.access_token) return res.status(400).json({ error: "Google kodu kabul etmedi. Bağlantıyı yeniden başlat." });
      if (!j.refresh_token) return res.status(400).json({ error: "Google kalıcı yetki vermedi. Bağlantıyı yeniden dene (izin ekranında Devam'a bas)." });
      let email = "";
      try {
        const u = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", { headers: { Authorization: "Bearer " + j.access_token }, signal: AbortSignal.timeout(10000) });
        email = (await u.json()).email || "";
      } catch { /* e-posta gösterimi isteğe bağlı */ }
      // SAHİBE KİLİT: GOOGLE_OWNER_EMAILS (virgülle) ayarlıysa yalnızca bu hesaplar bağlanabilir; yetki hemen iptal edilir.
      const owners = String(process.env.GOOGLE_OWNER_EMAILS || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
      if (owners.length && !owners.includes(String(email).toLowerCase())) {
        await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ token: j.refresh_token }), signal: AbortSignal.timeout(10000) }).catch(() => {});
        return res.status(403).json({ error: "Bu bağlayıcı yalnızca uygulama sahibi içindir." });
      }
      return res.status(200).json({ ok: true, sealed: await seal({ rt: j.refresh_token, email }), email, scope: j.scope || "" });
    }
    if (b.route === "google-status" || b.route === "google-revoke") {
      const { rt, email } = await unseal(b.sealed);
      if (b.route === "google-revoke") {
        await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ token: rt }), signal: AbortSignal.timeout(10000) }).catch(() => {});
        return res.status(200).json({ ok: true });
      }
      const { ok } = await tokenCall({ refresh_token: rt, grant_type: "refresh_token" });
      return res.status(200).json({ ok, email });
    }
    return res.status(400).json({ error: "Bilinmeyen işlem." });
  } catch {
    return res.status(400).json({ error: "Bağlantı bilgisi çözülemedi. Hesabı yeniden bağla." });
  }
}
