#!/usr/bin/env node
import React from "react"
import { render } from "ink"
import App from "./App.js"
import { VERSION } from "./logo.js"

const cwd = process.cwd()
const args = process.argv.slice(2)

if (args[0] === "--version" || args[0] === "-v") {
  const { VERSION } = await import("./logo.js")
  console.log(`Mini AI v${VERSION}`)
  process.exit(0)
}

if (args[0] === "--help" || args[0] === "-h") {
  console.log(`Mini AI CLI v${VERSION}

Kullanım:
  miniai                  TUI'yi aç
  miniai --agent "görev"  Otonom ajan: planla→uygula→doğrula→kurtar
  miniai --version        Sürümü göster
  miniai --help           Bu yardımı göster

TUI komutları:
  /help       Yardımı göster
  /model      Model seç
  /resume     Önceki sohbeti yükle
  /login      Google ile giriş yap
  /logout     Çıkış yap
  /agent      Ajan modu
  /clear      Sohbeti temizle
  /exit       Çık

Kısayollar:
  Enter     Mesaj gönder
  Escape    Ana ekrana dön / çık
  Ctrl+C    Çık
`)
  process.exit(0)
}

// ── Headless ajan modu: miniai --agent "görev" ──────────────────────────────
if (args[0] === "--agent" || args[0] === "-a") {
  const task = args.slice(1).join(" ").trim()
  if (!task) { console.error('Kullanım: miniai --agent "görev"'); process.exit(1) }
  const model = process.env.MINIAI_MODEL || "fast"
  const show = process.env.MINIAI_VERBOSE !== "0"
  const { runAgentLoop } = await import("./miniai-agent.js")
  const res = await runAgentLoop(model, task, cwd, Number(process.env.MINIAI_MAX_STEPS) || 30, (e: any) => {
    const d = e.data || {}
    switch (e.type) {
      case "plan": if (show) console.log("\n\x1b[1;36m\ud83d\udccb PLAN\x1b[0m\n" + d.text); break
      case "checkpoint": if (show) console.log("\x1b[2m\u26f3 checkpoint: " + d.ref + "\x1b[0m"); break
      case "context": if (show) console.log("\x1b[2m\ud83d\udcc1 " + d.root + " | " + (d.lang || []).join(",") + " | do\u011frulama: " + (d.verifyCmd || "yok") + "\x1b[0m"); break
      case "round": if (show && d.round > 1) console.log("\x1b[33m\u21ba tur " + d.round + "/" + d.maxRounds + "\x1b[0m"); break
      case "tool_call": if (show) console.log("  \x1b[34m\u2192\x1b[0m " + d.name + " " + JSON.stringify(d.args || {}).slice(0, 100)); break
      case "verify": console.log((d.ok ? "  \x1b[32m\u2713 DO\u011eRULAMA GE\u00c7T\u0130\x1b[0m" : "  \x1b[31m\u2717 DO\u011eRULAMA BA\u015eARISIZ\x1b[0m") + " (" + (d.cmd || "atland\u0131") + ")" + (d.changed === false ? " \x1b[33m[ama de\u011fi\u015fiklik yok!]\x1b[0m" : "")); break
      case "no_change": if (show) console.log("  \x1b[33m\u26a0\ufe0f de\u011fi\u015fiklik yok \u2014 ajan tekrar denemeye zorlan\u0131yor (tur " + d.round + ")\x1b[0m"); break
      case "recover": if (show) console.log("  \x1b[33m\u21bb kurtarma \u2014 hata geri besleniyor\x1b[0m"); break
      case "summary": { const f = (d.files || []); console.log("  \x1b[35m📦 " + f.length + " dosya değişti (+" + (d.added||0) + " −" + (d.removed||0) + ")" + (f.length ? "\n     " + f.slice(0,8).join(", ") : "") + "\x1b[0m"); break }
      case "aborted": console.log("  \x1b[33m\u23f9 kullan\u0131c\u0131 taraf\u0131ndan durduruldu\x1b[0m"); break
      case "error": console.error("  \x1b[31m\u2717 " + d.message + "\x1b[0m"); break
      case "response": console.log("\n\x1b[1;32m\ud83e\udd16 " + d.text + "\x1b[0m"); break
    }
  })
  console.log(res.verified ? "\n\x1b[1;32m\u2705 DO\u011eRULANDI\x1b[0m" : "\n\x1b[1;33m\u26a0\ufe0f  do\u011frulanamad\u0131\x1b[0m")
  process.exit(res.verified ? 0 : 1)
}

const origStderrWrite = process.stderr.write.bind(process.stderr)
process.stderr.write = function(chunk: any, ...args: any[]) {
  const str = typeof chunk === 'string' ? chunk : chunk.toString()
  if (str.includes('Warning:') || str.includes('duplicate key')) return true
  return origStderrWrite(chunk, ...args)
}
// patchConsole: Ink dışı console çıktısının TUI'yi bozmasını engeller (titremeyi azaltır)
render(<App cwd={cwd} />, { exitOnCtrlC: false, patchConsole: true })
