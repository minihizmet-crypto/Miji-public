// Bağlayıcılar: Gmail/Drive (Google OAuth, yalnızca okuma) ve YouTube (herkese açık veri).
// Gizli anahtarlar sunucuda; tarayıcıda yalnızca mühürlü (şifreli) yenileme jetonu durur.
export const GOOGLE_CLIENT_ID = "688648931403-6co37hcch1b49bnkhhj37e8sfjpkn9kn.apps.googleusercontent.com";
const REDIRECT = "https://miniai-eta.vercel.app"; // Google Cloud'da kayıtlı tek yönlendirme adresi
const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/drive.readonly"];

export type GoogleConn = { sealed: string; email?: string };
const K_G = "mini_conn_google";
const K_Y = "mini_conn_youtube";
const K_S = "mini_gc_state";
const K_M = "mini_conn_maps";

export const getGoogle = (): GoogleConn | null => { try { return JSON.parse(localStorage.getItem(K_G) || "null"); } catch { return null; } };
export const youtubeOn = (): boolean => { try { return localStorage.getItem(K_Y) === "1"; } catch { return false; } };
export const setYoutube = (on: boolean) => { try { on ? localStorage.setItem(K_Y, "1") : localStorage.removeItem(K_Y); } catch { /* kota */ } };

/** Ajan isteğine eklenecek bağlayıcı bilgisi (yoksa undefined). */
export function connectorsPayload() {
  const g = getGoogle();
  const y = youtubeOn();
  const m = getMaps();
  // Haritalar varsayılan AÇIK (yer adıyla arama kişisel veri istemez); konum yalnızca paylaşıldıysa gider.
  return { ...(g ? { google: { sealed: g.sealed } } : {}), ...(y ? { youtube: true } : {}), ...(m && m.off ? { mapsOff: true } : { maps: m && typeof m.lat === "number" ? { lat: m.lat, lon: m.lon } : {} }) };
}

/** Haritalar (OpenStreetMap): isteğe bağlı yaklaşık konum (~1 km hassasiyet) — "yakınımdaki…" için. */
export type MapsConn = { lat?: number; lon?: number; off?: boolean };
export const getMaps = (): MapsConn | null => { try { return JSON.parse(localStorage.getItem(K_M) || "null"); } catch { return null; } };
export const setMaps = (v: MapsConn | null) => { try { v ? localStorage.setItem(K_M, JSON.stringify(v)) : localStorage.removeItem(K_M); } catch { /* kota */ } };
export function askLocation(): Promise<{ lat: number; lon: number } | null> {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100 }),
      () => res(null), { timeout: 8000, maximumAge: 600000 });
  });
}

const LOCATION_KEYWORDS = /yakın|nerede|çevre|civardaki|civar|etraf|harita|yol tarifi|uzaklık|mesafe|rota|navigasyon|en yakın|buraya|buradaki|bura|semt|mahalle|semtim|çevrem|etrafım/i;
export function needsLocation(text: string): boolean {
  return LOCATION_KEYWORDS.test(text);
}

export async function ensureLocation(): Promise<{ lat: number; lon: number } | null> {
  const m = getMaps();
  if (m && typeof m.lat === "number" && typeof m.lon === "number") return { lat: m.lat, lon: m.lon };
  const loc = await askLocation();
  if (loc) setMaps({ lat: loc.lat, lon: loc.lon });
  return loc;
}

export function startGoogleAuth() {
  const state = "mini-gc." + crypto.randomUUID();
  sessionStorage.setItem(K_S, state);
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID, redirect_uri: REDIRECT, response_type: "code", scope: SCOPES.join(" "),
    access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
  }).toString();
  location.href = u.toString();
}

/** Google'dan dönüşte (index.html'in yakaladığı ?code&state) kodu sunucuda jetona çevirir. */
export async function finishGoogleAuth(): Promise<{ ok: boolean; email?: string; error?: string } | null> {
  const qs = (window as any).__miniGc as string | undefined;
  if (!qs) return null;
  delete (window as any).__miniGc;
  const p = new URLSearchParams(qs);
  const state = p.get("state") || "";
  if (!state.startsWith("mini-gc.")) return null;
  if (state !== sessionStorage.getItem(K_S)) return { ok: false, error: "Güvenlik doğrulaması başarısız. Bağlantıyı yeniden başlat." };
  sessionStorage.removeItem(K_S);
  const code = p.get("code");
  if (p.get("error") || !code) return { ok: false, error: p.get("error") === "access_denied" ? "İzin verilmedi." : "Google yetkilendirmesi tamamlanmadı." };
  try {
    const r = await fetch("/api/youtube-search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ route: "google-exchange", code }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.sealed) return { ok: false, error: j.error || "Bağlantı kurulamadı." };
    localStorage.setItem(K_G, JSON.stringify({ sealed: j.sealed, email: j.email || "" }));
    return { ok: true, email: j.email };
  } catch {
    return { ok: false, error: "Sunucuya ulaşılamadı." };
  }
}

export async function disconnectGoogle() {
  const g = getGoogle();
  try { localStorage.removeItem(K_G); } catch { /* yok */ }
  if (g) {
    try { await fetch("/api/youtube-search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ route: "google-revoke", sealed: g.sealed }) }); } catch { /* yetki zaten silindi sayılır */ }
  }
}
