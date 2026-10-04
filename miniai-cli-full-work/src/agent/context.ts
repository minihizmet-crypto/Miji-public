// Mini Agent — Proje Bağlamı: ajanın kodu keşfetmekle vakit kaybetmemesi için
// repo haritası, komut tespiti ve "işaret dosyaları" üretir.
import fs from "fs"
import path from "path"
import { execSync } from "child_process"

const IGNORE = new Set(["node_modules", ".git", "dist", "build", ".venv", "__pycache__", ".mini", ".next", "coverage"])

export type ProjectProfile = {
  root: string
  tree: string
  scripts: Record<string, string>
  verifyCmd: string | null       // derleme/test komutu
  testCmd: string | null
  lang: string[]
  isGit: boolean
  gitStatus: string
  gitBranch: string
}

function readJSON(p: string): any | null { try { return JSON.parse(fs.readFileSync(p, "utf8")) } catch { return null } }

export function projectMap(root: string, maxDepth = 3, maxEntries = 120): string {
  const out: string[] = []
  const walk = (dir: string, depth: number, prefix: string) => {
    if (depth > maxDepth || out.length >= maxEntries) return
    let entries: fs.Dirent[]
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
    entries.sort((a, b) => (a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1))
    for (const e of entries) {
      if (out.length >= maxEntries) return
      if (e.name.startsWith(".") && e.name !== ".env.example") continue
      if (IGNORE.has(e.name)) continue
      if (e.isDirectory()) { out.push(`${prefix}${e.name}/`); walk(path.join(dir, e.name), depth + 1, prefix + "  ") }
      else out.push(`${prefix}${e.name}`)
    }
  }
  walk(root, 0, "")
  return out.join("\n")
}

export function detectProject(root: string): ProjectProfile {
  const pkg = readJSON(path.join(root, "package.json"))
  const scripts: Record<string, string> = pkg?.scripts || {}
  let verifyCmd: string | null = null
  if (scripts.build) verifyCmd = "npm run build"
  else if (scripts.typecheck) verifyCmd = "npm run typecheck"
  else if (fs.existsSync(path.join(root, "tsconfig.json"))) verifyCmd = "npx tsc --noEmit"
  else if (scripts.lint) verifyCmd = "npm run lint"
  else if (fs.existsSync(path.join(root, "pyproject.toml"))) verifyCmd = "python3 -m py_compile $(git ls-files '*.py' | head -50)"
  let testCmd: string | null = scripts.test && !/no test specified/i.test(scripts.test) ? "npm test" : null

  const lang: string[] = []
  if (pkg) lang.push("node")
  if (fs.existsSync(path.join(root, "tsconfig.json"))) lang.push("typescript")
  if (fs.existsSync(path.join(root, "requirements.txt")) || fs.existsSync(path.join(root, "pyproject.toml"))) lang.push("python")
  if (fs.existsSync(path.join(root, "go.mod"))) lang.push("go")
  if (fs.existsSync(path.join(root, "Cargo.toml"))) lang.push("rust")

  const isGit = fs.existsSync(path.join(root, ".git"))
  let gitStatus = "", gitBranch = ""
  if (isGit) {
    try {
      gitStatus = execSync("git status --short", { cwd: root, encoding: "utf8" }) || ""
      gitBranch = execSync("git branch --show-current", { cwd: root, encoding: "utf8" }).trim()
    } catch {}
  }
  return { root, tree: projectMap(root), scripts, verifyCmd, testCmd, lang, isGit, gitStatus, gitBranch }
}

export function contextBlock(p: ProjectProfile): string {
  const parts = [
    `PROJE KÖKÜ: ${p.root}`,
    `DİL/ORTAM: ${p.lang.join(", ") || "bilinmiyor"}`,
    p.isGit ? `GIT: dal=${p.gitBranch || "?"}` : "GIT: yok",
    p.gitStatus ? `GIT DEĞİŞİKLİKLERİ:\n${p.gitStatus.trim()}` : "",
    Object.keys(p.scripts).length ? `npm scripts: ${JSON.stringify(p.scripts)}` : "",
    p.verifyCmd ? `DOĞRULAMA KOMUTU: ${p.verifyCmd}` : "DOĞRULAMA KOMUTU: yok (uygun bir komut seç)",
    `DOSYA AĞACI:\n${p.tree}`,
  ].filter(Boolean)
  return parts.join("\n")
}
