// Mini Agent — Doğrulama: değişiklikleri gerçekten derleyip/test ederek kapı tutar.
// "Yaptım" demek yetmez; çıktı kanıt olmalı.
// ⚡ ASENKRON: spawnSync yerine spawn → TUI donmaz, Ctrl+C çalışır.
import { spawn } from "child_process"
import type { ProjectProfile } from "./context.js"

export type VerifyResult = { ok: boolean; cmd: string; output: string; durationMs: number; skipped?: boolean }

export function verifyCommand(p: ProjectProfile): string | null {
  return p.verifyCmd || p.testCmd || null
}

export function runVerify(root: string, cmd: string | null, timeoutMs = 300000, signal?: AbortSignal): Promise<VerifyResult> {
  if (!cmd) return Promise.resolve({ ok: true, cmd: "", output: "(doğrulama komutu yok — atlandı)", durationMs: 0, skipped: true })
  const t0 = Date.now()
  const MAX = 400_000
  return new Promise<VerifyResult>((resolve) => {
    let out = ""
    let done = false
    let child: ReturnType<typeof spawn>
    const finish = (ok: boolean) => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (signal) signal.removeEventListener("abort", onAbort)
      const output = out.trim() || (ok ? "(çıktı yok)" : "(hata çıktısı yok)")
      resolve({ ok, cmd, output, durationMs: Date.now() - t0 })
    }
    const onAbort = () => { try { child.kill("SIGKILL") } catch {} ; finish(false) }
    const timer = setTimeout(() => { try { child.kill("SIGKILL") } catch {} ; finish(false) }, timeoutMs)

    try { child = spawn(cmd, { shell: true, cwd: root }) } catch { return finish(false) }
    const push = (d: Buffer) => { if (out.length < MAX) out += d.toString() }
    child.stdout?.on("data", push)
    child.stderr?.on("data", push)
    child.on("error", () => finish(false))
    child.on("close", (code) => finish(code === 0))
    if (signal) signal.addEventListener("abort", onAbort, { once: true })
  })
}

/** Çıktının modelin görmesi gereken kısmını seçer (hata varsa kuyruğu ver). */
export function condense(output: string, maxChars = 2500): string {
  if (output.length <= maxChars) return output
  const lines = output.split("\n")
  const errLines = lines.filter(l => /error|hata|fail|exception|cannot|not found|expected|✗/i.test(l))
  if (errLines.length) return errLines.slice(0, 25).join("\n").slice(0, maxChars)
  return output.slice(-maxChars)
}
