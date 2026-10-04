// Build öncesi ortam değişkenleri kontrolü (ESM).
// Kullanım: node scripts/check-env.js   (veya npm run build:check-env)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const requiredEnvVars = [
  "VITE_AI_SUPABASE_URL",
  "VITE_AI_SUPABASE_PUBLISHABLE_KEY",
  "VITE_GOOGLE_CLIENT_ID",
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadDotEnvFiles() {
  const all = {};
  for (const file of [".env", ".env.local", ".env.production"]) {
    const p = path.join(root, file);
    if (!fs.existsSync(p)) continue;
    const content = fs.readFileSync(p, "utf8");
    for (const line of content.split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (m) all[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return all;
}

const fileEnv = loadDotEnvFiles();
const missing = requiredEnvVars.filter(
  (key) => !(process.env[key] || fileEnv[key])
);

if (missing.length > 0) {
  console.error("❌ Eksik environment variables:");
  missing.forEach((key) => console.error("   - " + key));
  console.error("\n📝 .env dosyasını oluşturun / doldurun:");
  console.error("   cp .env.example .env");
  process.exit(1);
}

console.log("✅ Tüm gerekli environment variables mevcut.");
console.log("   (Supabase URL + anon key + Google client id)");
