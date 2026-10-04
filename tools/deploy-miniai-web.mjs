#!/usr/bin/env node
// ============================================================================
// tools/deploy-miniai-web.mjs — miniai-web projesine REST API ile deploy.
// Kullanım:  node tools/deploy-miniai-web.mjs
// Önkoşul:   dist/ hazır (npm run build) + VERCEL_TOKEN (/root/.mini/vercel.env)
// ============================================================================
import fs from "fs";
import path from "path";
import crypto from "crypto";

const ROOT = path.resolve(process.cwd());
const VERCEL_TOKEN = process.env.VERCEL_TOKEN || (fs.existsSync("/root/.mini/vercel.env") ? fs.readFileSync("/root/.mini/vercel.env", "utf8").trim() : "");
if (!VERCEL_TOKEN) { console.error("VERCEL_TOKEN yok"); process.exit(1); }

const TEAM_ID = "team_0b30Bs1z7AWleAIbwhmkiDr0N";
const SLUG = "minihizmet-6025s-projects";
const PROJECT_NAME = "miniai-web";
const PROJECT_ID = "prj_xuETPaqg23TndjbEphBVEX69vlRX";
const DIST = path.join(ROOT, "dist");
const SKIP = new Set(["agent-source.js", "_unused", "node_modules", ".git", "__pycache__"]);

const sha1 = (b) => crypto.createHash("sha1").update(b).digest("hex");
function walk(dir, base = dir) {
  let out = [];
  for (const f of fs.readdirSync(dir)) {
    if (SKIP.has(f)) continue;
    const p = path.join(dir, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) out = out.concat(walk(p, base));
    else {
      const rel = path.relative(base, p).replace(/\\/g, "/");
      const buf = fs.readFileSync(p);
      out.push({ file: rel, size: st.size, sha: sha1(buf), buffer: buf });
    }
  }
  return out;
}
async function up(f) {
  const r = await fetch(`https://api.vercel.com/v2/files?slug=${SLUG}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${VERCEL_TOKEN}`, "Content-Length": String(f.size), "x-vercel-digest": f.sha },
    body: f.buffer,
  });
  if ([200, 201, 409].includes(r.status)) return true;
  console.error("upload hata", f.file, r.status, (await r.text()).slice(0, 200));
  return false;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!fs.existsSync(DIST) || !fs.existsSync(path.join(DIST, "index.html"))) { console.error("dist/ yok — önce `npm run build`"); process.exit(1); }
  const distFiles = walk(DIST);
  const apiFiles = walk(path.join(ROOT, "api")).map((f) => ({ ...f, file: `api/${f.file}` }));
  const vj = fs.readFileSync(path.join(ROOT, "vercel.json"));
  const files = [...distFiles, ...apiFiles, { file: "vercel.json", size: vj.length, sha: sha1(vj), buffer: vj }];
  console.log(`Toplam ${files.length} dosya (dist ${distFiles.length} + api ${apiFiles.length}).`);
  for (const f of files) await up(f);

  const res = await fetch(`https://api.vercel.com/v13/deployments?slug=${SLUG}&forceNew=1`, {
    method: "POST",
    headers: { Authorization: `Bearer ${VERCEL_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: PROJECT_NAME,
      project: PROJECT_ID,
      target: "production",
      files: files.map((f) => ({ file: f.file, sha: f.sha, size: f.size })),
      projectSettings: { framework: null, buildCommand: null, outputDirectory: null, installCommand: null, devCommand: null },
    }),
  });
  const d = await res.json();
  if (!d.id) { console.error("deploy hatası:", JSON.stringify(d).slice(0, 400)); process.exit(1); }
  console.log(`Deployment: ${d.id} (${d.url}) — READY bekleniyor...`);

  for (let i = 0; i < 40; i++) {
    await sleep(3000);
    const c = await fetch(`https://api.vercel.com/v13/deployments/${d.id}?slug=${SLUG}`, { headers: { Authorization: `Bearer ${VERCEL_TOKEN}` } }).then((r) => r.json());
    process.stdout.write(`  ${c.readyState}\n`);
    if (c.readyState === "READY") { console.log(`\n✅ CANLI: https://${c.url}\n   https://miniai-web.vercel.app`); return; }
    if (["ERROR", "CANCELED"].includes(c.readyState)) { console.error("deploy başarısız:", c.errorMessage || c.error); process.exit(1); }
  }
  console.error("zaman aşımı (READY gelmedi)"); process.exit(1);
}
main().catch((e) => { console.error("hata:", e); process.exit(1); });
