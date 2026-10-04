#!/usr/bin/env node
// ============================================================================
// tools/e2b-site-test.mjs — E2B masaüstünde siteyi gerçek tarayıcıyla test eder:
//  1) headless Chrome ile sayfaları yükler, JS hatası tarar, ekran görüntüsü alır
//  2) XFCE masaüstünde Chrome'u açar (görsel kanıt)
// Kullanım: node tools/e2b-site-test.mjs [url...]
// ============================================================================
import { Sandbox } from "e2b";
import fs from "fs";
import path from "path";

const KEY = process.env.E2B_API_KEY
  || JSON.parse(fs.readFileSync("/root/.e2b/config.json", "utf8")).projectApiKey;
const OUT = process.env.OUT_DIR || "/root/e2b-test";
fs.mkdirSync(OUT, { recursive: true });

const URLS = process.argv.slice(2).length ? process.argv.slice(2) : [
  "https://miniai-web.vercel.app/",
  "https://miniai-web.vercel.app/agent",
];
const ERR_PATTERNS = ["React is not defined", "is not defined", "Uncaught", "ChunkLoadError", "Fatal", "Application error"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const sbx = await Sandbox.create("desktop", { apiKey: KEY, timeoutMs: 600000, envs: { DISPLAY: ":0" } });
  console.log("sandbox:", sbx.sandboxId);
  const report = { sandboxId: sbx.sandboxId, pages: [] };
  try {
    for (const url of URLS) {
      const safe = url.replace(/[^a-z0-9]+/gi, "_").slice(-40);
      // 1) headless: DOM + hata taraması
      const dom = await sbx.commands.run(
        `google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars --window-size=1366,900 --virtual-time-budget=12000 --dump-dom "${url}" 2>/tmp/chrome.err || true`,
        { timeoutMs: 60000 }
      ).catch((e) => ({ stdout: "", stderr: String(e) }));
      const html = String(dom.stdout || "");
      const errTxt = await sbx.commands.run("cat /tmp/chrome.err 2>/dev/null | tail -40", { timeoutMs: 10000 }).then((r) => String(r.stdout || "")).catch(() => "");
      // 2) headless ekran görüntüsü
      const shot = `/tmp/${safe}.png`;
      await sbx.commands.run(
        `google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars --window-size=1366,900 --virtual-time-budget=12000 --screenshot="${shot}" "${url}" >/dev/null 2>&1 || true`,
        { timeoutMs: 60000 }
      ).catch(() => {});
      let saved = null;
      try {
        const u8 = await sbx.files.read(shot, { format: "bytes" });
        saved = path.join(OUT, `${safe}.png`);
        fs.writeFileSync(saved, Buffer.from(u8));
      } catch (_) {}
      const found = ERR_PATTERNS.filter((p) => html.includes(p) || errTxt.includes(p));
      const hasApp = /welcome|mini ai|görev|gorev|mesaj|ajan|input|textarea|button/i.test(html);
      report.pages.push({ url, htmlLen: html.length, hasApp, errorPatterns: found, screenshot: saved, chromeErr: errTxt.slice(0, 400) });
      console.log(`\n[${url}] htmlLen=${html.length} app=${hasApp} hatalar=${found.join(", ") || "YOK"} → ${saved}`);
    }

    // 3) Görsel kanıt: XFCE masaüstünde Chrome ile siteyi aç + ekran görüntüsü
    await sbx.commands.run("nohup Xvfb :0 -ac -screen 0 1366x900x24 >/tmp/xvfb.log 2>&1 &", { timeoutMs: 15000 }).catch(() => {});
    await sleep(2000);
    await sbx.commands.run("DISPLAY=:0 nohup startxfce4 >/tmp/xfce.log 2>&1 &", { timeoutMs: 15000 }).catch(() => {});
    await sleep(5000);
    await sbx.commands.run(`DISPLAY=:0 nohup google-chrome --no-sandbox --start-maximized "${URLS[0]}" >/tmp/chrome.log 2>&1 &`, { timeoutMs: 15000 }).catch(() => {});
    await sleep(9000);
    await sbx.commands.run("DISPLAY=:0 scrot /tmp/desktop.png", { timeoutMs: 20000 }).catch(() => {});
    try {
      const u8 = await sbx.files.read("/tmp/desktop.png", { format: "bytes" });
      const p = path.join(OUT, "desktop.png");
      fs.writeFileSync(p, Buffer.from(u8));
      report.desktopScreenshot = p;
      console.log("\nmasaüstü ekran görüntüsü:", p);
    } catch (_) {}
  } finally {
    try { await sbx.kill(); } catch (_) {}
  }
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
  console.log("\n=== ÖZET ===");
  for (const p of report.pages) console.log(`${p.errorPatterns.length ? "❌" : "✅"} ${p.url} (html ${p.htmlLen}, uygulama=${p.hasApp})`);
  console.log("rapor:", path.join(OUT, "report.json"));
}
main().catch((e) => { console.error("test hatası:", e); process.exit(1); });
