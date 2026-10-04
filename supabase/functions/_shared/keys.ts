// supabase/functions/_shared/keys.ts
//
// GERÇEK API key üretimi + projede kullanımı.
//
// İki farklı şey var, karıştırma:
//  A) PROJE ANAHTARI  : senin platformunun ürettiği key. Üretilen sitenin backend'i
//                       senin proxy'ne bu key ile gider. Gerçekten üretilir, hash'lenip
//                       DB'ye yazılır, plaintext SADECE bir kez döner.
//  B) 3. PARTİ ANAHTAR: OpenAI/Maps/Stripe gibi. Kullanıcıdan alınır, şifrelenip saklanır,
//                       sandbox'a .env olarak enjekte edilir. ASLA client bundle'ına girmez.
//
// Şifreleme: AES-GCM, anahtar = env SECRETS_ENC_KEY (32 byte, base64).
// Hash: SHA-256. Doğrulama sabit zamanlı.

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64encode(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function b64decode(s: string): Uint8Array {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function encKey(): Promise<CryptoKey> {
  const raw = Deno.env.get("SECRETS_ENC_KEY");
  if (!raw) throw new Error("SECRETS_ENC_KEY yok. `openssl rand -base64 32` ile üret ve secret olarak ekle.");
  const bytes = b64decode(raw);
  if (bytes.length !== 32) throw new Error("SECRETS_ENC_KEY 32 byte olmalı (base64).");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(plain: string): Promise<string> {
  const key = await encKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plain));
  return `${b64encode(iv)}.${b64encode(ct)}`;
}

export async function decryptSecret(packed: string): Promise<string> {
  const [ivB64, ctB64] = packed.split(".");
  if (!ivB64 || !ctB64) throw new Error("bozuk şifreli değer");
  const key = await encKey();
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b64decode(ivB64) },
    key,
    b64decode(ctB64),
  );
  return dec.decode(pt);
}

async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------------------------------------------------------------- A) proje anahtarı

export type IssuedKey = { id: string; plaintext: string; prefix: string };

/** Gerçek, kriptografik olarak rastgele key üretir. Plaintext bir daha asla okunamaz. */
export async function issueProjectKey(
  db: SupabaseClient,
  projectId: string,
  label = "default",
): Promise<IssuedKey> {
  const rand = crypto.getRandomValues(new Uint8Array(24));
  const body = b64encode(rand).replace(/[+/=]/g, "").slice(0, 32);
  const plaintext = `mk_live_${body}`;
  const prefix = plaintext.slice(0, 12);

  const { data, error } = await db
    .from("project_api_keys")
    .insert({
      project_id: projectId,
      label,
      key_prefix: prefix,
      key_hash: await sha256Hex(plaintext),
    })
    .select("id")
    .single();

  if (error) throw new Error(`key insert: ${error.message}`);
  return { id: data.id as string, plaintext, prefix };
}

/** Gelen isteğin Authorization header'ını doğrular. Geçerliyse project_id döner. */
export async function verifyProjectKey(
  db: SupabaseClient,
  authHeader: string | null,
): Promise<{ projectId: string; keyId: string } | null> {
  const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
  if (!token || !token.startsWith("mk_live_")) return null;

  const hash = await sha256Hex(token);
  const { data, error } = await db
    .from("project_api_keys")
    .select("id, project_id, key_hash, revoked_at")
    .eq("key_prefix", token.slice(0, 12))
    .limit(5);

  if (error || !data) return null;
  for (const row of data) {
    if (row.revoked_at) continue;
    if (timingSafeEqual(hash, row.key_hash as string)) {
      await db.from("project_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", row.id);
      return { projectId: row.project_id as string, keyId: row.id as string };
    }
  }
  return null;
}

export async function revokeProjectKey(db: SupabaseClient, keyId: string): Promise<void> {
  const { error } = await db
    .from("project_api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", keyId);
  if (error) throw new Error(`revoke: ${error.message}`);
}

// ---------------------------------------------------------------- B) 3. parti anahtarlar

export async function putProjectSecret(
  db: SupabaseClient,
  projectId: string,
  name: string,
  value: string,
): Promise<void> {
  if (!/^[A-Z][A-Z0-9_]*$/.test(name)) throw new Error(`geçersiz secret adı: ${name}`);
  if (name.startsWith("VITE_")) {
    throw new Error(`${name}: VITE_ önekli secret client bundle'ına sızar. Öneki kaldır.`);
  }
  const { error } = await db.from("project_secrets").upsert(
    { project_id: projectId, name, value_enc: await encryptSecret(value) },
    { onConflict: "project_id,name" },
  );
  if (error) throw new Error(`secret upsert: ${error.message}`);
}

export async function loadProjectSecrets(
  db: SupabaseClient,
  projectId: string,
): Promise<Record<string, string>> {
  const { data, error } = await db
    .from("project_secrets")
    .select("name, value_enc")
    .eq("project_id", projectId);
  if (error) throw new Error(`secret list: ${error.message}`);

  const out: Record<string, string> = {};
  for (const row of data ?? []) {
    out[row.name as string] = await decryptSecret(row.value_enc as string);
  }
  return out;
}

/**
 * Sandbox'a gerçek .env yazar ve hangi anahtarların EKSİK olduğunu döner.
 * Eksik olanlar UI'da kullanıcıdan istenir — model uydurma key yazamaz.
 */
export async function materializeEnv(opts: {
  db: SupabaseClient;
  projectId: string;
  required: Array<{ env_key: string; name: string; why: string }>;
  writeFile: (path: string, content: string) => Promise<void>;
}): Promise<{ envPath: string; missing: Array<{ env_key: string; name: string; why: string }> }> {
  const secrets = await loadProjectSecrets(opts.db, opts.projectId);
  const missing = opts.required.filter((r) => !secrets[r.env_key]);

  const lines = Object.entries(secrets).map(([k, v]) => `${k}=${v}`);
  // Üretilen sitenin kendi backend'i senin proxy'ne bu iki değişkenle gider.
  if (!secrets["PLATFORM_API_BASE"]) {
    lines.push(`PLATFORM_API_BASE=${Deno.env.get("PLATFORM_API_BASE") ?? ""}`);
  }
  await opts.writeFile(".env", lines.join("\n") + "\n");
  await opts.writeFile(
    ".env.example",
    opts.required.map((r) => `# ${r.name}: ${r.why}\n${r.env_key}=`).join("\n") + "\n",
  );
  return { envPath: ".env", missing };
}

export function adminDb(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}
