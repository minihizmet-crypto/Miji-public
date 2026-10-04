import fs from "fs";

const URL = process.env.AGENT_URL || "https://miniai-8txaulglo-minihizmet-6025s-projects.vercel.app/api/agent";
const OUT = "/storage/emulated/0/Alarms";
const prompt = process.argv[2] || "Bilgisayarı aç, Firefox'u başlat, adres/arama çubuğuna tıkla ve 'minahmet' yaz.";

const res = await fetch(URL, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ operation: "run", prompt, autoApprove: true }),
});

const reader = res.body.getReader();
const dec = new TextDecoder();
let buf = "", shot = 0;
const types = {};

while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buf += dec.decode(value, { stream: true });
  const parts = buf.split("\n\n");
  buf = parts.pop() || "";
  for (const p of parts) {
    const line = p.split("\n").find((l) => l.startsWith("data: "));
    if (!line) continue;
    let ev; try { ev = JSON.parse(line.slice(6)); } catch { continue; }
    types[ev.type] = (types[ev.type] || 0) + 1;
    const d = ev.data || {};
    if (ev.type === "desktop_screenshot" && d.image) {
      shot++;
      const b64 = String(d.image).replace(/^data:image\/\w+;base64,/, "");
      const f = `${OUT}/ajan_test_${String(shot).padStart(2, "0")}.png`;
      fs.writeFileSync(f, Buffer.from(b64, "base64"));
      console.log(`[kayit] ${f} (${fs.statSync(f).size} bayt)`);
    }
    if (ev.type === "plan") console.log("[plan]", d.text);
    if (ev.type === "tool_call") console.log("[arac]", d.name, JSON.stringify(d.args).slice(0, 120));
    if (ev.type === "desktop_action") console.log("[masaustu]", d.name, "->", String(d.output || "").slice(0, 120));
    if (ev.type === "termminal" || ev.type === "terminal") console.log("[komut]", String(d.output || "").slice(0, 120));
    if (ev.type === "desktop_analysis") console.log("[gorsel-analiz]", String(d.text || "").slice(0, 300));
    if (ev.type === "desktop_detection") console.log("[roboflow]", JSON.stringify(d.detections || []).slice(0, 300));
    if (ev.type === "response") console.log("[yanit]", String(d.text || "").slice(0, 400));
    if (ev.type === "error") console.log("[HATA]", d.message);
  }
}
console.log("\nOlay ozeti:", JSON.stringify(types));
