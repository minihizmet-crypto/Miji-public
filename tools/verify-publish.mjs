import fs from "fs";
const URL = process.env.AGENT_URL;
if (!URL) { console.error("AGENT_URL yok"); process.exit(1); }
const prompt = process.argv[2] || "/home/user/site/index.html olustur: kisa bir kafe tanitim sitesi.";

let sandboxId = null, attempt = 0, done = false, liveUrl = null;

while (attempt < 10 && !done) {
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
      if (ev.type === "file_created") console.log("  DOSYA", dt.path);
      if (ev.type === "site_pack") console.log("  SITE_PACK", JSON.stringify(dt));
      if (ev.type === "url" && dt.url) { liveUrl = dt.url; console.log("  URL EVENT:", dt.url); }
      if (ev.type === "continue") sawContinue = true;
      if (ev.type === "error") console.log("  HATA", dt.message);
      if (ev.type === "done") { if (dt.url) liveUrl = dt.url; console.log("  DONE url=", dt.url, "siteHtml=", !!dt.siteHtml); }
    }
  }
  attempt++;
  if (!sawContinue) break;
}
console.log("\nsandbox=", sandboxId, "attempt=", attempt, "LIVE=", liveUrl);
if (liveUrl) {
  try {
    const r = await fetch(liveUrl, { redirect: "follow" });
    const body = await r.text();
    console.log("CANLI LINK HTTP=", r.status, "| icerik uzunluk=", body.length, "| html mi=", /<html|<!doctype/i.test(body));
  } catch (e) { console.log("canli link erisilemedi:", e.message); }
}
