import fs from "fs";
const URL = process.env.AGENT_URL;
const OUT = "/storage/emulated/0/Alarms";
if (!URL) { console.error("AGENT_URL yok"); process.exit(1); }
const prompt = process.argv[2] || "3 sayfali e-ticaret sitesi: /home/user/site/index.html, urunler.html, sepet.html ve css/style.css ayri dosyalar. Gercek ve guzel olsun.";

let sandboxId = null, attempt = 0, done = false;
const files = new Set();

while (attempt < 12 && !done) {
  let sawContinue = false;
  const res = await fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ operation: "run", prompt, autoApprove: true, sandboxId, resume: attempt > 0 }) });
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { done: d, value } = await reader.read(); if (d) break;
    buf += dec.decode(value, { stream: true }); const parts = buf.split("\n\n"); buf = parts.pop() || "";
    for (const p of parts) {
      const line = p.split("\n").find((l) => l.startsWith("data: ")); if (!line) continue;
      let ev; try { ev = JSON.parse(line.slice(6)); } catch { continue; }
      const dt = ev.data || {};
      if (ev.type === "sandbox" && dt.id) sandboxId = dt.id;
      if (ev.type === "file_created" && dt.path) { files.add(dt.path); console.log("[DOSYA]", dt.path); }
      if (ev.type === "tool_call") console.log("  [arac]", dt.name);
      if (ev.type === "continue") { sawContinue = true; console.log("  ↻ continue (ara durum kaydedildi)"); }
      if (ev.type === "error") console.log("  [HATA]", dt.message);
      if (ev.type === "desktop_screenshot" && dt.image) { try { fs.writeFileSync(`${OUT}/longtask_preview.png`, Buffer.from(dt.image.split(",",1)[1] || dt.image.split(",")[1], "base64")); } catch {} }
      if (ev.type === "done") { done = !sawContinue && true; console.log("[DONE]", "zip=", dt.fileName, "url=", dt.url); }
    }
  }
  attempt++;
  if (!sawContinue) break;
}
console.log(`\nBitti. Deneme=${attempt}, sandbox=${sandboxId}, dosyalar=${files.size}`);
