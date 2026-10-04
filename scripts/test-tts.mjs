// TTS sağlayıcı testi — api/speak.js handler'ını yerelde çalıştırır.
// Kullanım: TTSAI_API_KEY=... node scripts/test-tts.mjs
// Env yoksa .env.local / .env dosyalarından okumayı dener.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadDotEnv(file) {
  const p = path.join(root, file);
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadDotEnv(".env.local");
loadDotEnv(".env");

const { default: handler } = await import(path.join(root, "api/speak.js"));

function makeRes() {
  let code = 0, body = null; const hdrs = {};
  return {
    status(c) { code = c; return this; },
    setHeader(k, v) { hdrs[k] = v; return this; },
    json(o) { body = JSON.stringify(o); return this; },
    send(b) { body = b; return this; },
    _get() {
      const bytes = body && body.byteLength !== undefined ? body.byteLength : (body ? body.length : 0);
      return { code, bytes, provider: hdrs["X-MiniAI-Voice-Provider"] };
    },
  };
}

const modes = ["piper", "vits", "melotts", "kokoro"];
let ok = 0;
for (const m of modes) {
  const res = makeRes();
  await handler({ method: "POST", body: { text: "Merhaba ben Mini AI bu benim sesim", ttsaiModel: m } }, res);
  const r = res._get();
  if (r.code === 200 && r.provider) ok++;
  console.log(`${r.code === 200 ? "✅" : "❌"} ${m} → ${JSON.stringify(r)}`);
}
console.log(`\n${ok}/${modes.length} ses çalışıyor.`);
process.exit(ok === modes.length ? 0 : 1);
