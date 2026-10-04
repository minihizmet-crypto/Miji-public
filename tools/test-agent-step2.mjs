import fs from "fs";
const URL = process.env.AGENT_URL || "https://miniai-8txaulglo-minihizmet-6025s-projects.vercel.app/api/agent";
const OUT = "/storage/emulated/0/Alarms";

async function call(body, tag) {
  const res = await fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = "", sandbox = null, shot = 0, lastErr = "";
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true }); const parts = buf.split("\n\n"); buf = parts.pop() || "";
    for (const p of parts) {
      const line = p.split("\n").find((l) => l.startsWith("data: ")); if (!line) continue;
      let ev; try { ev = JSON.parse(line.slice(6)); } catch { continue; }
      const d = ev.data || {};
      if (ev.type === "sandbox") sandbox = d.id;
      if (ev.type === "desktop_screenshot" && d.image) {
        shot++; const b64 = String(d.image).replace(/^data:image\/\w+;base64,/, "");
        const f = `${OUT}/${tag}_${String(shot).padStart(2, "0")}.png`;
        fs.writeFileSync(f, Buffer.from(b64, "base64")); console.log(`[kayit] ${f}`);
      }
      if (ev.type === "desktop_action") console.log(`[${tag}] ${d.name} -> ${String(d.output || "").slice(0, 100)}`);
      if (ev.type === "error") { lastErr = d.message; console.log(`[${tag}][HATA]`, d.message); }
    }
  }
  return { sandbox, lastErr };
}

const env = process.env.SANDBOX_ID || null;
// 1) sandbox kimliğini al (gerekiyorsa)
const id = env || (await call({ operation: "run", prompt: "ekrani goster" , approved: [{ id: "1", name: "desktop_screenshot", args: {} }] }, "look")).sandbox;
console.log("sandbox_id =", id);

// 2) firefox zaten açılmış olmalı; odağa al, adres çubuğuna yaz, ekran al
await call({ operation: "run", prompt: "adres cubuguna minahmet yaz", sandboxId: id, approved: [
  { id: "1", name: "desktop_key", args: { keys: "ctrl+l" } },
  { id: "2", name: "desktop_type", args: { text: "minahmet" } },
  { id: "3", name: "desktop_screenshot", args: {} },
] }, "yaz");
