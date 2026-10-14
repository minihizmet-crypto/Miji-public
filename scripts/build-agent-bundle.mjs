#!/usr/bin/env node
// api/agent.mjs, esbuild ile bundle edilmiş TEK dosyadır ve bundle'ın SONUNDA
// "// api/agent-source.js" işaretinden sonra UYGULAMA KODU gelir (node_modules gövdesi başta).
//
// Bu betik, depoda tutulan okunabilir kaynağı (api/agent-source.js) bundle'a geri yazar;
// böylece node_modules gövdesi aynen korunur ve ajan kodunu düzenlemek için esbuild/tam
// bağımlılık kurulumu gerekmez.
//
// Kullanım:
//   node scripts/build-agent-bundle.mjs            # api/agent-source.js -> api/agent.mjs
//   node scripts/build-agent-bundle.mjs --extract  # api/agent.mjs  -> api/agent-source.js (kaynağı çıkar)
import fs from "node:fs";
import path from "node:path";

const MARKER = "// api/agent-source.js";
const MJS = path.resolve("api/agent.mjs");
const SRC = path.resolve("api/agent-source.js");
const extract = process.argv.includes("--extract");

const full = fs.readFileSync(MJS, "utf8");
const i = full.indexOf(MARKER);
if (i < 0) {
  console.error(`✗ ${MJS} içinde "${MARKER}" işareti bulunamadı`);
  process.exit(1);
}

if (extract) {
  fs.writeFileSync(SRC, full.slice(i));
  console.log(`✓ kaynak çıkarıldı: ${SRC} (${full.length - i} bayt)`);
} else {
  if (!fs.existsSync(SRC)) {
    console.error(`✗ kaynak yok: ${SRC} (önce --extract ile çıkar)`);
    process.exit(1);
  }
  const tail = fs.readFileSync(SRC, "utf8");
  fs.writeFileSync(MJS, full.slice(0, i) + tail);
  console.log(`✓ birleştirildi: ${i} + ${tail.length} = ${i + tail.length} bayt -> ${MJS}`);
}
