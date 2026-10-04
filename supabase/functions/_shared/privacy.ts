// supabase/functions/_shared/privacy.ts
//
// "Niyet anlama, API key ve görsel üretiminden alınan her şeyi SADECE proje
// içinde sakla; dışarıya verme." — bu dosya o kuralın teknik zorlayıcısı.
//
// Üç kapı:
//   1) DEPOLAMA: her kayıt project_id ile yazılır, storage private bucket'ta
//      projects/<projectId>/... altına konur. Public URL asla üretilmez.
//   2) YAYIN: SSE/HTTP'ye giden her nesne redact()'ten geçer. Key plaintext,
//      secret değeri, ham intake JSON'u, imza/base64 görsel dışarı çıkamaz.
//   3) KOD: üretilen projede dış CDN/3. parti görsel veya key sızıntısı olamaz.

export type Redacted<T> = T;

const SECRET_KEY_HINTS =
  /(api[_-]?key|secret|token|password|passwd|authorization|bearer|private[_-]?key|service[_-]?role|anon[_-]?key|plaintext|b64_json|base64)/i;

/** Bilinen anahtar formatları: sk-..., sb_secret_..., ghp_..., eyJ... (JWT) */
const SECRET_VALUE_RE =
  /\b(sk-[A-Za-z0-9_\-]{16,}|sk_live_[A-Za-z0-9]{16,}|rk_live_[A-Za-z0-9]{16,}|sb_(secret|publishable)_[A-Za-z0-9_\-]{10,}|ghp_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_\-]{20,}|eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,})/g;

export function maskValue(v: string): string {
  if (v.length <= 8) return "***";
  return `${v.slice(0, 4)}…${v.slice(-2)} (${v.length} karakter)`;
}

export function scrubString(s: string): string {
  return s
    .replace(SECRET_VALUE_RE, (m) => maskValue(m))
    // data:image/...;base64,XXXX -> kısalt (SSE'yi de şişiriyor)
    .replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{40,}/g, "data:image/*;base64,[proje içinde]");
}

/**
 * Dışarıya (SSE, HTTP response, log) çıkacak HER nesne buradan geçer.
 * Anahtar adı hassassa değeri maskeler, string değerleri tarar.
 */
export function redact<T>(input: T, depth = 0): T {
  if (depth > 8) return "[derin]" as unknown as T;
  if (input == null) return input;
  if (typeof input === "string") return scrubString(input) as unknown as T;
  if (typeof input !== "object") return input;
  if (input instanceof Uint8Array || input instanceof ArrayBuffer) {
    return "[binary — proje deposunda]" as unknown as T;
  }
  if (Array.isArray(input)) return input.map((v) => redact(v, depth + 1)) as unknown as T;

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (SECRET_KEY_HINTS.test(k)) {
      out[k] = typeof v === "string" ? maskValue(v) : "[gizli]";
      continue;
    }
    // ham niyet/intake çıktısı dışarı verilmez, sadece özet alanlar
    if (k === "raw_intake" || k === "intake_raw" || k === "model_raw") {
      out[k] = "[proje içinde]";
      continue;
    }
    out[k] = redact(v, depth + 1);
  }
  return out as unknown as T;
}

/** emit sarmalayıcı: orchestrator sadece bunu kullanmalı. */
export function safeEmit(emit: (event: string, data: unknown) => void) {
  return (event: string, data: unknown) => emit(event, redact(data));
}

/** console.log yerine. Loglar da dışarı sızabilir. */
export function safeLog(...parts: unknown[]): void {
  console.log(...parts.map((p) => (typeof p === "string" ? scrubString(p) : redact(p))));
}

// --------------------------------------------------------- depolama kapsamı

export const PRIVATE_BUCKET = "project-private";

/** Her dosya projenin kendi klasöründe. Cross-project okuma RLS ile kapalı. */
export function projectScopedPath(projectId: string, kind: "images" | "intake" | "snapshots", name: string): string {
  const clean = name.replace(/^\/+/, "").replace(/\.\./g, "");
  return `projects/${projectId}/${kind}/${clean}`;
}

/**
 * Public URL ÜRETME. Sadece kısa ömürlü, oturum sahibi için imzalı URL.
 * Süre varsayılan 10 dk; link paylaşılsa bile hızla ölür.
 */
export async function signedProjectUrl(
  storage: { from: (b: string) => { createSignedUrl: (p: string, s: number) => Promise<{ data: { signedUrl: string } | null; error: unknown }> } },
  path: string,
  seconds = 600,
): Promise<string> {
  const { data, error } = await storage.from(PRIVATE_BUCKET).createSignedUrl(path, seconds);
  if (error || !data) throw new Error("imzalı URL alınamadı");
  return data.signedUrl;
}

/** Niyet/spec kalıcı yazımı: her zaman project_id ile, asla global tabloya. */
export async function persistIntent(
  db: { from: (t: string) => { upsert: (v: unknown, o?: unknown) => Promise<{ error: unknown }> } },
  projectId: string,
  spec: unknown,
): Promise<void> {
  const { error } = await db.from("project_intent").upsert(
    { project_id: projectId, spec, updated_at: new Date().toISOString() },
    { onConflict: "project_id" },
  );
  if (error) throw new Error(`niyet kaydedilemedi: ${String(error)}`);
}

// ------------------------------------------------------- üretilen kod kapısı

export type LeakFinding = { path: string; problem: string };

/**
 * Üretilen projede sızıntı taraması:
 *  - kaynak kodda gömülü gerçek anahtar
 *  - .env dosyasının repo'ya/istemciye taşınması
 *  - VITE_ öneki ile secret ifşası
 *  - dış CDN görseli (görsel proje içinde olmalı)
 */
export function scanLeaks(files: Array<{ path: string; content: string }>): LeakFinding[] {
  const out: LeakFinding[] = [];
  for (const f of files) {
    if (/^(\.env(\..*)?|.*\/\.env(\..*)?)$/.test(f.path)) {
      // .env sandbox'ta olmalı ama snapshot/çıktıya girmemeli
      out.push({ path: f.path, problem: ".env dışa aktarılan dosya listesinde; snapshot dışında tutulmalı" });
      continue;
    }
    if (!/\.(t|j)sx?$|\.html$|\.json$/.test(f.path)) continue;

    const hit = f.content.match(SECRET_VALUE_RE);
    if (hit) out.push({ path: f.path, problem: `koda gömülü anahtar: ${maskValue(hit[0])}` });

    const vite = f.content.match(/VITE_[A-Z0-9_]*(SECRET|SERVICE_ROLE|PRIVATE|API_KEY)[A-Z0-9_]*/);
    if (vite) out.push({ path: f.path, problem: `${vite[0]} istemci paketine girer; sunucuya taşı` });

    const cdn = f.content.match(/https?:\/\/(images\.unsplash|via\.placeholder|placehold\.co|picsum\.photos|source\.unsplash)[^"'`\s)]*/);
    if (cdn) out.push({ path: f.path, problem: `dış görsel kaynağı: ${cdn[0].slice(0, 60)} — görsel proje içinde üretilmeli` });
  }
  return out;
}

export function leaksToPrompt(findings: LeakFinding[]): string {
  if (findings.length === 0) return "";
  return `## GİZLİLİK İHLALLERİ (derhal düzelt)
${findings.map((f) => `- ${f.path}: ${f.problem}`).join("\n")}

Kurallar: anahtarlar sadece .env içinde ve sadece sunucu tarafında okunur;
görseller sadece projenin src/assets klasöründen import edilir; dış CDN yok.`;
}

/** Snapshot'a girmeyecek dosyalar (sır ve çöp). */
export function stripSensitive<T extends { path: string }>(files: T[]): T[] {
  return files.filter(
    (f) =>
      !/(^|\/)\.env(\..*)?$/.test(f.path) &&
      !/(^|\/)node_modules\//.test(f.path) &&
      !/(^|\/)\.git\//.test(f.path) &&
      !/(^|\/)\.agent\/secrets/.test(f.path),
  );
}
