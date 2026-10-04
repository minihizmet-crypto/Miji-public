/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AI_SUPABASE_URL?: string;
  readonly VITE_AI_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_GITHUB_CLIENT_ID?: string;
  readonly VITE_OPENROUTER_API_KEYS?: string;
  readonly VITE_NVIDIA_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
