// Mini Agent — Kalıcı Proje Hafızası.
// Ajan her oturumda sıfırdan başlamaz: proje hakkında öğrendiklerini saklar ve
// sonraki görevlerde bağlama enjekte eder (mimari, komutlar, kurallar, kararlar).
import fs from "fs"
import path from "path"
import os from "os"
import crypto from "crypto"

const HOME = process.env.MINIAI_HOME || path.join(os.homedir(), ".miniai")
const PROJ_DIR = path.join(HOME, "projects")

function projKey(root: string): string {
  const h = crypto.createHash("sha1").update(path.resolve(root)).digest("hex").slice(0, 12)
  return `${path.basename(path.resolve(root))}-${h}`
}

function memFile(root: string): string {
  const d = path.join(PROJ_DIR, projKey(root))
  try { fs.mkdirSync(d, { recursive: true }) } catch {}
  return path.join(d, "memory.md")
}

export type MemoryEntry = { ts: string; kind: "fact" | "decision" | "convention" | "gotcha"; text: string }

export function readMemory(root: string): string {
  try { return fs.readFileSync(memFile(root), "utf8") } catch { return "" }
}

export function remember(root: string, kind: MemoryEntry["kind"], text: string): void {
  const line = `- [${new Date().toISOString().slice(0, 16)}] (${kind}) ${text.trim().replace(/\s+/g, " ")}`
  try { fs.appendFileSync(memFile(root), line + "\n") } catch {}
}

export function memoryBlock(root: string, limit = 40): string {
  const raw = readMemory(root).trim()
  if (!raw) return ""
  const lines = raw.split("\n").filter(Boolean)
  const recent = lines.slice(-limit)
  return `PROJE HAFIZASI (önceki oturumlarda öğrenilenler):\n${recent.join("\n")}`
}

/** Görev metnine en alakalı hafıza satırlarını seçer (basit anahtar kelime skoru). */
export function relevantMemory(root: string, task: string, k = 12): string {
  const raw = readMemory(root).trim()
  if (!raw) return ""
  const terms = task.toLowerCase().split(/\W+/).filter(w => w.length > 3)
  const lines = raw.split("\n").filter(Boolean)
  if (!terms.length) return memoryBlock(root, k)
  const scored = lines.map(l => ({ l, s: terms.reduce((a, t) => a + (l.toLowerCase().includes(t) ? 1 : 0), 0) }))
  const top = scored.filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, k).map(x => x.l)
  const chosen = top.length ? top : lines.slice(-k)
  return `PROJE HAFIZASI (alakalı):\n${chosen.join("\n")}`
}
