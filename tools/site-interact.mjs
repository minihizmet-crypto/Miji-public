import fs from "fs";
const URL = process.env.AGENT_URL;
const SID = process.env.SANDBOX_ID;
const OUT = "/storage/emulated/0/Alarms";
const MSG = process.env.MSG || "Merhaba! Neler yapabildigini ve ozelliklerini kisaca anlat.";
if (!URL || !SID) { console.error("AGENT_URL/SANDBOX_ID yok"); process.exit(1); }

async function call(approved, tag) {
  const res = await fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: "run", prompt: "site kontrol", sandboxId: SID, approved }) });
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = "", shot = 0;
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true }); const parts = buf.split("\n\n"); buf = parts.pop() || "";
    for (const p of parts) {
      const line = p.split("\n").find((l) => l.startsWith("data: ")); if (!line) continue;
      let ev; try { ev = JSON.parse(line.slice(6)); } catch { continue; }
      const d = ev.data || {};
      if (ev.type === "desktop_screenshot" && d.image) {
        shot++; const b64 = String(d.image).replace(/^data:image\/\w+;base64,/, "");
        const f = `${OUT}/${tag}_${String(shot).padStart(2, "0")}.png`;
        fs.writeFileSync(f, Buffer.from(b64, "base64")); console.log(`[kayit] ${f}`);
      }
      if (ev.type === "desktop_action") console.log(`[${tag}] ${d.name} -> ${String(d.output || "").slice(0, 120)}`);
      if (ev.type === "error") console.log(`[${tag}][HATA] ${d.message}`);
    }
  }
}

// sohbet kutusuna tikla, yaz, gonder, ekran al
await call([
  { id: "1", name: "desktop_click", args: { x: 500, y: 738 } },
  { id: "2", name: "desktop_type", args: { text: MSG } },
  { id: "3", name: "desktop_key", args: { keys: "Return" } },
  { id: "4", name: "desktop_screenshot", args: {} },
], "chat");
