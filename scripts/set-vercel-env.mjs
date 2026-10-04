// Vercel projesine ortam değişkenlerini ekler/günceller.
// Kullanım: node scripts/set-vercel-env.mjs
const TOKEN = process.env.VERCEL_TOKEN;
if (!TOKEN) { console.error("VERCEL_TOKEN gerekli"); process.exit(1); }
const TEAM_ID = "team_0b30Bs1z7AWleAIbwhmkiDrN";
const PROJECT_ID = "prj_Do4QtKiDoTFHCj92GDyrWAjFRfIj";
const API = `https://api.vercel.com/v10/projects/${PROJECT_ID}/env?teamId=${TEAM_ID}`;

// Değerleri doğrudan .env.local'dan okuyoruz (tek kaynak gerçek).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadDotEnv(file) {
  const p = path.join(root, file);
  if (!fs.existsSync(p)) return {};
  const all = {};
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m) all[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return all;
}

const envLocal = { ...loadDotEnv(".env.local"), ...loadDotEnv(".env") };

const keys = [
  "VITE_AI_SUPABASE_URL",
  "VITE_AI_SUPABASE_PUBLISHABLE_KEY",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "VITE_GOOGLE_CLIENT_ID",
  "ADMIN_SECRET_CODE",
  // İletişim/Demo talep akışı (api/contact.js)
  "CONTACT_OWNER_EMAIL",
  "CONTACT_SIGN_SECRET",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
  // Seslendirme (api/speak.js — tts.ai nöral sesleri)
  "TTSAI_API_KEY",
];

for (const key of keys) {
  const value = envLocal[key];
  if (value === undefined || value === "") {
    console.error(`⚠️  ${key} bulunamadı (atlanıyor)`);
    continue;
  }
  const body = {
    key,
    value,
    type: "encrypted",
    target: ["production", "preview", "development"],
  };
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok || res.status === 200 || (data && data.key)) {
    console.log(`✅ ${key} -> ${(data.key ? "güncellendi/eklendi" : "ok")}`);
  } else {
    console.error(`❌ ${key}: HTTP ${res.status} ${JSON.stringify(data)}`);
  }
}
console.log("Bitti.");
