// integrity.ts — client-side device fingerprint + human-behavior telemetry.
// Sends pointer/click telemetry to /api/behavior for server-side bot scoring,
// and stamps requests with a stable device id + optional admin credential.
let cachedDeviceId: string | null = null;

// Fast non-crypto hash (djb2-style, two seeds) for a stable-ish device id.
function djb2(str: string, seed: number): number {
  let h = seed;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return h >>> 0;
}
export function getDeviceId(): string {
  if (cachedDeviceId) return cachedDeviceId;
  const parts: string[] = [];
  try {
    parts.push(navigator.userAgent);
    parts.push(`${screen.width}x${screen.height}x${screen.colorDepth || 0}dpr:${window.devicePixelRatio || 1}`);
    parts.push(`${navigator.language}|${(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })()}`);
    parts.push(`cpu:${navigator.hardwareConcurrency || 0} mem:${(navigator as any).deviceMemory || 0}`);
    try { parts.push(Array.from((navigator as any).plugins || []).map((p: any) => p.name).slice(0, 8).join(",")); } catch { }
    try {
      const c = document.createElement("canvas"); c.width = 240; c.height = 60;
      const ctx = c.getContext("2d");
      if (ctx) { ctx.textBaseline = "top"; ctx.font = "14px 'Arial'"; ctx.fillStyle = "#f60"; ctx.fillRect(0, 0, 120, 30); ctx.strokeStyle = "#069"; ctx.strokeRect(0, 0, 100, 30); ctx.fillText("mini-ai\x00\x01\x02", 2, 15); parts.push(c.toDataURL().slice(0, 512)); }
    } catch { }
  } catch { parts.push("fault"); }
  const joined = parts.join("|");
  const a = djb2(joined, 5381).toString(16);
  const b = djb2(joined, 1315423911).toString(16);
  cachedDeviceId = `dev_${a}${b}`;
  return cachedDeviceId;
}

export const SITE_API_KEY = "mk_6LVtmuCgD9YiGG_PSw_VGw";

export function securityHeaders(): Record<string, string> {
  const h: Record<string, string> = { "x-device-id": getDeviceId(), "x-api-key": SITE_API_KEY };
  if (typeof window !== "undefined") {
    const pw = window.localStorage.getItem("mini_admin_pw");
    if (pw) h["x-admin"] = pw;
  }
  return h;
}

// ---------- behavior telemetry ----------
type Pt = { x: number; y: number; ts: number };
let samples: Pt[] = [];
let clicks: Pt[] = [];
let flusher: number | null = null;
function flush() {
  if (typeof navigator === "undefined" || !navigator.sendBeacon) return;
  const payload = { samples, clicks, w: window.innerWidth, h: window.innerHeight, t: new Date().getTime() };
  if (samples.length || clicks.length) {
    try { navigator.sendBeacon("/api/security?kind=behavior", new Blob([JSON.stringify(payload)], { type: "application/json" })); } catch { }
  }
  samples = []; clicks = [];
}
export function startBehaviorTracking() {
  if (typeof window === "undefined" || (window as any).__behaviorStarted) return;
  (window as any).__behaviorStarted = true;
  let last = 0;
  window.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - last < 40) return; // ~25 samples/sec
    last = now;
    samples.push({ x: e.clientX, y: e.clientY, ts: now });
  });
  window.addEventListener("pointerdown", (e) => {
    clicks.push({ x: e.clientX, y: e.clientY, ts: performance.now() });
    if (clicks.length >= 40) flush();
  });
  const schedule = () => { if (flusher) window.clearInterval(flusher); flusher = window.setInterval(flush, 4000); };
  schedule();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  window.addEventListener("pagehide", flush);
}
