// Mini Agent — Güvenlik: git checkpoint'leri ve geri dönüş.
// Ajanın yaptığı değişiklikler geri alınabilir olsun (onay sormadığı için şart).
import fs from "fs"
import path from "path"
import crypto from "crypto"
import { execSync } from "child_process"

const SIG_IGNORE = new Set(["node_modules", ".git", "dist", "build", ".venv", "__pycache__", ".mini", ".next", "coverage", ".cache"])

/** Çalışma ağacının imzası — değişiklik tespiti için (git olmasa da çalışır). */
export function treeSignature(root: string): string {
  const h = crypto.createHash("sha1")
  const walk = (d: string) => {
    let es: fs.Dirent[]
    try { es = fs.readdirSync(d, { withFileTypes: true }) } catch { return }
    es.sort((a, b) => a.name.localeCompare(b.name))
    for (const e of es) {
      if (SIG_IGNORE.has(e.name) || e.name.startsWith(".")) continue
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else { try { const st = fs.statSync(p); h.update(p + ":" + st.size + ":" + Math.floor(st.mtimeMs)) } catch {} }
    }
  }
  walk(root)
  return h.digest("hex")
}

export function hasGit(root: string): boolean {
  return fs.existsSync(path.join(root, ".git"))
}

function run(root: string, cmd: string): string {
  try { return execSync(cmd, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) } catch (e: any) { return (e.stdout || "") + (e.stderr || "") }
}

/** Mevcut hali commit'ler; başarılıysa commit hash döner. Değişiklik yoksa null. */
export function checkpoint(root: string, label: string): string | null {
  if (!hasGit(root)) return null
  const status = run(root, "git status --porcelain").trim()
  if (!status) return null
  run(root, "git add -A")
  run(root, `git commit -q -m ${JSON.stringify("mini-agent checkpoint: " + label.slice(0, 60))}`)
  return run(root, "git rev-parse --short HEAD").trim() || null
}

/** Belirtilen ref'in değişikliklerini geri alır (dosyaları o hale getirir). */
export function revertTo(root: string, ref: string): boolean {
  if (!hasGit(root)) return false
  const out = run(root, `git reset --hard ${ref}`)
  return !/fatal|error/i.test(out)
}

export function lastCommit(root: string): string | null {
  if (!hasGit(root)) return null
  const h = run(root, "git rev-parse --short HEAD").trim()
  return h || null
}

export function diffStat(root: string): string {
  if (!hasGit(root)) return ""
  return run(root, "git diff --stat").trim()
}

/** Değişen/eklenen dosyaların listesi (git status --porcelain). */
export function changedFiles(root: string): string[] {
  if (!hasGit(root)) return []
  return run(root, "git status --porcelain")
    .split("\n").map(l => l.trim()).filter(Boolean)
    .map(l => l.replace(/^[A-Z?!]{1,2}\s+/, ""))
}

/** "+N -M" özeti (staged+unstaged). */
export function diffNumstat(root: string): { files: string[]; added: number; removed: number } {
  if (!hasGit(root)) return { files: [], added: 0, removed: 0 }
  const out = run(root, "git diff --numstat") + "\n" + run(root, "git diff --cached --numstat")
  let added = 0, removed = 0
  const files = new Set<string>()
  for (const line of out.split("\n")) {
    const m = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/)
    if (!m) continue
    if (m[1] !== "-") added += Number(m[1])
    if (m[2] !== "-") removed += Number(m[2])
    files.add(m[3])
  }
  return { files: [...files], added, removed }
}

export function initGit(root: string): boolean {
  if (hasGit(root)) return true
  run(root, "git init -q")
  run(root, 'git config user.email "mini-agent@local"')
  run(root, 'git config user.name "Mini Agent"')
  return hasGit(root)
}
