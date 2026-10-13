// =====================================================================
// Tip-güvenli ortam (environment) yapılandırması
// ---------------------------------------------------------------------
// ÖNEMLİ: Vite'te yalnızca `VITE_` önekli değişkenler client bundle'a
// gömülür ve TARAYICIYA AÇIK (public) olur. Bu yüzden frontend'te asla
// gerçek bir secret tutulmaz — sadece public değerler (Supabase anon
// key, OAuth client id) merkezileştirilir.
//
// Gerçek secret'lar (örn. ADMIN_SECRET_CODE) yalnızca backend'de
// (api/*) `process.env` üzerinden okunur; frontend'e asla girmez.
// =====================================================================

const read = (keys: string[]): string => {
  for (const key of keys) {
    const v = (import.meta.env as Record<string, string | undefined>)[key];
    if (v && v.trim().length > 0) return v.trim();
  }
  return "";
};

// Supabase proje URL'si — public (non-secret) bir değerdir.
// Proje kimliği her istemcide bundle'da zaten görünür; yine de
// merkezileştirmek ve tek noktadan yönetmek için buradan okunur.
const SUPABASE_URL = read(["VITE_AI_SUPABASE_URL", "VITE_SUPABASE_URL"])
  || "https://dhryhmkhdelwuzowyjbo.supabase.co";

// Supabase anon (publishable) key — public'tir ama env'den alınır;
// kaynak dosyaya hardcode edilmez.
const SUPABASE_ANON_KEY = read([
  "VITE_AI_SUPABASE_PUBLISHABLE_KEY",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "VITE_SUPABASE_ANON_KEY",
]);

// Public değer; env tanımsızsa projedeki varsayılan istemci kimliği kullanılır.
const GOOGLE_CLIENT_ID = read(["VITE_GOOGLE_CLIENT_ID"])
  || "930467842733-agt5u1agvpfvsg56mr844om9qa19ku01.apps.googleusercontent.com";
const GITHUB_CLIENT_ID = read(["VITE_GITHUB_CLIENT_ID"]);

export interface EnvConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  googleClientId: string;
  githubClientId: string;
  isProduction: boolean;
  isDev: boolean;
}

export const env: EnvConfig = {
  supabaseUrl: SUPABASE_URL,
  supabaseAnonKey: SUPABASE_ANON_KEY,
  googleClientId: GOOGLE_CLIENT_ID,
  githubClientId: GITHUB_CLIENT_ID,
  isProduction: import.meta.env.PROD,
  isDev: import.meta.env.DEV,
};

// ---------------------------------------------------------------------
// Helper'lar (eski kodun Import'u kolay geçsin diye)
// ---------------------------------------------------------------------
export const getSupabaseUrl = () => env.supabaseUrl;
export const getSupabaseAnonKey = () => env.supabaseAnonKey;
export const getGoogleClientId = () => env.googleClientId;
export const getGithubClientId = () => env.githubClientId;

export function buildFunctionsBaseUrl(projectUrl = env.supabaseUrl): string {
  return `${projectUrl.replace(/\/+$/, "")}/functions/v1`;
}

export default env;
