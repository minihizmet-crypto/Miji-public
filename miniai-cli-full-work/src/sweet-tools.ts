// ─────────────────────────────────────────────────────────────────────────────
// Mini AI — Sweet uyumlu araç katmanı (birebir isim + şema + davranış)
// Sweet tools.py'deki 31 aracın mini/TypeScript portu.
// ─────────────────────────────────────────────────────────────────────────────
import fs from "fs"
import os from "os"
import path from "path"
import crypto from "crypto"
import { spawnSync, spawn } from "child_process"
import { chatWithTools, chat, type Message } from "./api.js"

const MINIAI_HOME = process.env.MINIAI_HOME || path.join(os.homedir(), ".miniai")
const MEM_DIR = path.join(MINIAI_HOME, "memory")
const STATE_DIR = path.join(MINIAI_HOME, "state")
const MAX_OUT = 30000

function ensureDirs() {
  for (const d of [MINIAI_HOME, MEM_DIR, STATE_DIR]) {
    try { fs.mkdirSync(d, { recursive: true }) } catch {}
  }
}
const truncate = (s: string, n = MAX_OUT) =>
  s.length <= n ? s : s.slice(0, n) + `\n... [${s.length - n} karakter kırpıldı]`
const sha256 = (s: string) => crypto.createHash("sha256").update(s, "utf8").digest("hex")

function readJson<T = any>(file: string, def: T): T {
  try { return JSON.parse(fs.readFileSync(file, "utf8")) as T } catch { return def }
}
function writeJson(file: string, obj: any) {
  ensureDirs()
  fs.writeFileSync(file, JSON.stringify(obj, null, 2))
}
function resolvePath(p: string, cwd: string) {
  return path.isAbsolute(p) ? p : path.resolve(cwd, p)
}

// ── run_command (⚡ ASENKRON: TUI donmaz, Ctrl+C çalışır) ───────────────────
function toolRunCommand(args: any, cwd: string, signal?: AbortSignal): Promise<string> {
  const command: string = args.command
  if (!command) throw new Error("command gerekli")
  const wd = args.working_directory ? resolvePath(args.working_directory, cwd) : cwd
  const timeoutSec = Number.isFinite(args.timeout) ? Number(args.timeout) : 30
  const action = args.timeout_action || "kill"

  if (action === "detach") {
    const child = spawn(command, { shell: true, cwd: wd, detached: true, stdio: "ignore" })
    child.unref()
    return Promise.resolve(`Komut arka planda başlatıldı (PID ${child.pid}): ${command}`)
  }

  const MAXBUF = 1_000_000
  return new Promise<string>((resolve) => {
    let out = ""
    let done = false
    let child: ReturnType<typeof spawn>
    const finish = (msg: string) => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (signal) signal.removeEventListener("abort", onAbort)
      resolve(truncate(msg))
    }
    const onAbort = () => { try { child.kill("SIGKILL") } catch {} ; finish("(durduruldu)") }
    const timer = setTimeout(() => { try { child.kill("SIGKILL") } catch {} ; finish(`(Zaman aşımı ${timeoutSec}s)\n${out}`) }, Math.max(1, timeoutSec) * 1000)

    const dbg = (m: string) => { if (process.env.MINIAI_DEBUG_TOOL) { try { fs.appendFileSync("/tmp/miniai_tool.log", new Date().toISOString() + " " + m + "\n") } catch {} } }
    dbg("SPAWN cwd=" + wd + " cmd=" + command)
    try { child = spawn(command, { shell: true, cwd: wd }) } catch (e: any) { dbg("SPAWN-THROW " + e?.message); return finish(`(başlatılamadı) ${e?.message || e}`) }
    const push = (d: Buffer) => { if (out.length < MAXBUF) out += d.toString() }
    child.stdout?.on("data", push)
    child.stderr?.on("data", push)
    child.on("error", (e: any) => { dbg("ERROR " + (e?.message||e)); finish(`(hata) ${e?.message || e}`) })
    child.on("close", (code) => { dbg("CLOSE code=" + code + " len=" + out.length); finish(out || `(çıktı yok, exit ${code})`) })
    if (signal) { if (signal.aborted) onAbort(); else signal.addEventListener("abort", onAbort, { once: true }) }
  })
}

// ── read_file ────────────────────────────────────────────────────────────────
function toolReadFile(args: any, cwd: string): string {
  const p = resolvePath(args.file_path, cwd)
  if (!fs.existsSync(p)) throw new Error(`Dosya bulunamadı: ${p}`)
  const content = fs.readFileSync(p, "utf8")
  if (args.start_line || args.end_line) {
    const lines = content.split("\n")
    const s = Math.max(1, Number(args.start_line) || 1)
    const e = Math.min(lines.length, Number(args.end_line) || lines.length)
    const slice = lines.slice(s - 1, e).map((l, i) => `${s + i}\t${l}`).join("\n")
    return `# ${p} (satır ${s}-${e} / ${lines.length})\n${slice}`
  }
  return truncate(content)
}

// ── write_file ───────────────────────────────────────────────────────────────
function toolWriteFile(args: any, cwd: string): string {
  const p = resolvePath(args.file_path, cwd)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, args.content ?? "", "utf8")
  return `Yazıldı: ${p} (${Buffer.byteLength(args.content ?? "")} bayt, sha256 ${sha256(args.content ?? "").slice(0, 12)})`
}

// ── modify_file (apply_edits / replace_text / replace / insert / delete) ──────
function toolModifyFile(args: any, cwd: string): string {
  const p = resolvePath(args.file_path, cwd)
  if (!fs.existsSync(p)) throw new Error(`Dosya bulunamadı: ${p}`)
  let text = fs.readFileSync(p, "utf8")
  if (args.expected_sha256 && sha256(text) !== args.expected_sha256) {
    throw new Error("expected_sha256 uyuşmuyor — dosya değişmiş olabilir, yeniden okuyun.")
  }
  const op = args.patch ? "patch" : (args.operation || "apply_edits")

  if (op === "apply_edits") {
    const edits = args.edits || []
    if (!edits.length) throw new Error("apply_edits için 'edits' gerekli")
    for (const ed of edits) {
      const idx = text.indexOf(ed.old_text)
      if (idx === -1) throw new Error(`old_text bulunamadı: ${JSON.stringify(ed.old_text).slice(0, 60)}`)
      if (text.indexOf(ed.old_text, idx + 1) !== -1) throw new Error("old_text birden fazla eşleşiyor")
      text = text.slice(0, idx) + ed.new_text + text.slice(idx + ed.old_text.length)
    }
  } else if (op === "replace_text" || op === "replace") {
    if (args.old_text != null && args.new_text != null) {
      const idx = text.indexOf(args.old_text)
      if (idx === -1) throw new Error("old_text bulunamadı")
      text = text.slice(0, idx) + args.new_text + text.slice(idx + args.old_text.length)
    } else {
      const lines = text.split("\n")
      const s = Number(args.start_line), e = Number(args.end_line)
      if (!s || !e) throw new Error("start_line/end_line gerekli")
      const orig = lines.slice(s - 1, e).join("\n")
      if (args.expected_original != null && orig !== args.expected_original) throw new Error("expected_original uyuşmuyor")
      lines.splice(s - 1, e - s + 1, ...(args.content ?? "").split("\n"))
      text = lines.join("\n")
    }
  } else if (op === "insert") {
    const lines = text.split("\n")
    const at = Number(args.start_line) || lines.length + 1
    lines.splice(at - 1, 0, ...(args.content ?? "").split("\n"))
    text = lines.join("\n")
  } else if (op === "delete") {
    const lines = text.split("\n")
    const s = Number(args.start_line), e = Number(args.end_line)
    if (!s || !e) throw new Error("start_line/end_line gerekli")
    lines.splice(s - 1, e - s + 1)
    text = lines.join("\n")
  } else if (op === "patch") {
    const r = spawnSync("patch", ["-p0", "--forward"], { cwd, input: args.patch, encoding: "utf8" })
    if (r.status !== 0) throw new Error(`patch başarısız: ${r.stderr || r.stdout}`)
    return `Patch uygulandı: ${p}`
  } else {
    throw new Error(`Bilinmeyen operation: ${op}`)
  }

  fs.writeFileSync(p, text, "utf8")
  return `Güncellendi: ${p} (${op}, yeni sha256 ${sha256(text).slice(0, 12)})`
}

// ── list_directory ───────────────────────────────────────────────────────────
function toolListDirectory(args: any, cwd: string): string {
  const p = resolvePath(args.directory_path, cwd)
  if (!fs.existsSync(p)) throw new Error(`Dizin bulunamadı: ${p}`)
  const entries = fs.readdirSync(p, { withFileTypes: true })
  return entries.map(e => {
    if (e.isDirectory()) return `${e.name}/ (dir)`
    try { return `${e.name} (${fs.statSync(path.join(p, e.name)).size} B)` } catch { return `${e.name} (file)` }
  }).join("\n") || "(boş dizin)"
}

export { MINIAI_HOME, MEM_DIR, STATE_DIR, ensureDirs, truncate, sha256, readJson, writeJson, resolvePath }
export { toolRunCommand, toolReadFile, toolWriteFile, toolModifyFile, toolListDirectory }

// ── manage_todos ──────────────────────────────────────────────────────────────
function toolManageTodos(args: any): string {
  const f = path.join(STATE_DIR, "todos.json")
  let todos: any[] = readJson(f, [])
  const action = args.action
  if (action === "create") {
    for (const t of args.todos || []) {
      const ex = todos.find(x => x.id === t.id)
      if (ex) Object.assign(ex, t); else todos.push({ ...t })
    }
  } else if (action === "update") {
    for (const t of args.todos || []) {
      const ex = todos.find(x => x.id === t.id)
      if (ex) Object.assign(ex, t); else todos.push({ ...t })
    }
  } else if (action === "clear") {
    todos = []
  }
  writeJson(f, todos)
  if (action === "list" || true) {
    if (!todos.length) return "(todo yok)"
    return todos.map(t => `[${t.status}] ${t.id}: ${t.content}`).join("\n")
  }
  return "ok"
}

// ── hafıza (save/search/get) ──────────────────────────────────────────────────
function slug(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) }
function toolSaveMemory(args: any): string {
  ensureDirs()
  const title = (args.title || args.content.slice(0, 60)).trim()
  const ts = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 15)
  const file = `memory-${ts}-${slug(title)}.md`
  const body = `# ${title}\n\n- Tarih: ${new Date().toISOString()}\n- Keywords: ${args.keywords || ""}\n\n${args.content}\n`
  fs.writeFileSync(path.join(MEM_DIR, file), body, "utf8")
  const idxFile = path.join(MEM_DIR, "index.json")
  const idx = readJson<any[]>(idxFile, [])
  idx.unshift({ title, keywords: args.keywords || "", file, date: new Date().toISOString() })
  writeJson(idxFile, idx)
  return `Hafıza kaydedildi: ${file}`
}
function toolSearchMemories(args: any): string {
  const q = (args.query || "").toLowerCase()
  const limit = args.limit || 10
  const files = fs.existsSync(MEM_DIR) ? fs.readdirSync(MEM_DIR).filter(f => f.endsWith(".md")) : []
  const scored = files.map(f => {
    const c = fs.readFileSync(path.join(MEM_DIR, f), "utf8")
    const hay = (f + " " + c).toLowerCase()
    let score = 0
    for (const term of q.split(/\s+/).filter(Boolean)) {
      const n = hay.split(term).length - 1
      score += n
    }
    return { f, score, title: c.split("\n")[0].replace(/^#\s*/, "") }
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit)
  if (!scored.length) return `"${args.query}" için hafıza bulunamadı.`
  return scored.map(x => `• ${x.title}\n  file: ${x.f}`).join("\n")
}
function toolGetMemory(args: any): string {
  if (args.file) {
    const p = path.join(MEM_DIR, args.file)
    if (fs.existsSync(p)) return fs.readFileSync(p, "utf8")
  }
  if (args.title) {
    const t = args.title.toLowerCase()
    const f = fs.existsSync(MEM_DIR) ? fs.readdirSync(MEM_DIR).find(x => x.toLowerCase().includes(slug(t)) || x.toLowerCase().includes(t)) : null
    if (f) return fs.readFileSync(path.join(MEM_DIR, f), "utf8")
  }
  throw new Error("Hafıza bulunamadı")
}

// ── check_usage / context_usage ───────────────────────────────────────────────
function toolCheckUsage(args: any): string {
  const f = path.join(STATE_DIR, "usage.json")
  const u = readJson<any>(f, { events: [] })
  const now = Date.now()
  const windows: Record<string, number> = { last_hour: 3600e3, last_24h: 86400e3, today: 86400e3, this_week: 604800e3, this_month: 2592000e3, this_session: Infinity }
  const win = windows[args.interval] || 86400e3
  const evs = (u.events || []).filter((e: any) => now - e.ts <= win)
  const tokens = evs.reduce((a: number, e: any) => a + (e.tokens || 0), 0)
  return JSON.stringify({ interval: args.interval, events: evs.length, tokens, note: "yerel sayaç (billing yok)" }, null, 2)
}
function toolContextUsage(): string {
  const f = path.join(STATE_DIR, "context.json")
  const c = readJson<any>(f, { tokens: 0, limit: 200000 })
  return JSON.stringify({ tokens_used: c.tokens, limit: c.limit, percent: Math.round((c.tokens / c.limit) * 100) }, null, 2)
}

// ── web_search ────────────────────────────────────────────────────────────────
async function toolWebSearch(args: any): Promise<string> {
  const q = args.query
  const n = Math.min(10, Math.max(1, args.num_results || 5))
  try {
    const r = await fetch(`https://duckduckgo.com/html/?q=${encodeURIComponent(q)}`, {
      headers: { "user-agent": "Mozilla/5.0 (X11; Linux aarch64) MiniAI-CLI" },
    })
    const html = await r.text()
    const out: string[] = []
    const re = /<a[^>]+class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g
    let m
    while ((m = re.exec(html)) && out.length < n) {
      const url = decodeURIComponent((m[1].match(/uddg=([^&]+)/) || [, m[1]])[1])
      out.push(`• ${m[2].replace(/<[^>]+>/g, "").trim()}\n  ${url}`)
    }
    if (out.length) return out.join("\n")
  } catch {}
  return `Arama sonucu alınamadı (ağ kısıtlı olabilir): ${q}`
}

// ── görsel (view_image / analyze_image) — vision model üzerinden ──────────────
async function imageToDataUrl(ref: string): Promise<string> {
  if (/^https?:\/\//.test(ref)) return ref
  const p = path.resolve(ref)
  const b = fs.readFileSync(p)
  const ext = path.extname(p).slice(1).toLowerCase() || "png"
  const mime = ext === "jpg" ? "jpeg" : ext
  return `data:image/${mime};base64,${b.toString("base64")}`
}
async function toolAnalyzeImage(args: any): Promise<string> {
  const question = args.question || "Bu görseli detaylıca açıkla."
  try {
    const url = await imageToDataUrl(args.path)
    const res = await fetch((process.env.MINIAI_API_URL || "https://miniai-eta.vercel.app") + "/api/cli-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env.MINIAI_VISION_MODEL || "meta/llama-3.2-11b-vision-instruct",
        messages: [{ role: "user", content: [{ type: "text", text: question }, { type: "image_url", image_url: { url } }] }],
      }),
    })
    const data: any = await res.json()
    return data.text || `(görsel yanıtı yok: ${JSON.stringify(data).slice(0, 200)})`
  } catch (e: any) {
    return `Görsel analiz başarısız: ${e.message}`
  }
}

export { toolManageTodos, toolSaveMemory, toolSearchMemories, toolGetMemory, toolCheckUsage, toolContextUsage, toolWebSearch, toolAnalyzeImage }

// ── Durum okuma (TUI panelleri için) ─────────────────────────────────────────
export function readTodos(): Array<{ id: string; content: string; status: string }> {
  return readJson<any[]>(path.join(STATE_DIR, "todos.json"), [])
}

// ── Thread/mesaj + subagent motoru ────────────────────────────────────────────
import { threadTools, makeSubagentTools } from "./sweet-agents.js"
import { SWEET_TOOL_DEFS } from "./sweet-tool-defs.js"

let _subagentTools: ReturnType<typeof makeSubagentTools> | null = null
function subagentTools() {
  if (!_subagentTools) _subagentTools = makeSubagentTools((n, a) => executeSweetTool(n, a, process.cwd()))
  return _subagentTools
}

// ── Ana dağıtıcı: Sweet araç adları (snake_case) ──────────────────────────────
export async function executeSweetTool(toolName: string, args: Record<string, any>, cwd: string, signal?: AbortSignal): Promise<string> {
  const a = args || {}
  try {
    switch (toolName) {
      case "run_command": return await toolRunCommand(a, cwd, signal)
      case "read_file": return toolReadFile(a, cwd)
      case "write_file": return toolWriteFile(a, cwd)
      case "modify_file": return toolModifyFile(a, cwd)
      case "list_directory": return toolListDirectory(a, cwd)
      case "manage_todos": return toolManageTodos(a)
      case "save_memory": return toolSaveMemory(a)
      case "search_memories": return toolSearchMemories(a)
      case "get_memory": return toolGetMemory(a)
      case "check_usage": return toolCheckUsage(a)
      case "context_usage": return toolContextUsage()
      case "web_search": return await toolWebSearch(a)
      case "view_image":
      case "analyze_image": return await toolAnalyzeImage({ path: a.path || a.ref, question: a.question })

      case "create_thread": return threadTools.create_thread(a)
      case "list_threads": return threadTools.list_threads()
      case "read_thread": return threadTools.read_thread(a)
      case "reply_to_thread": return threadTools.reply_to_thread(a)
      case "check_messages": return threadTools.check_messages()
      case "create_agent_thread": return threadTools.create_agent_thread(a)
      case "list_agent_threads": return threadTools.list_agent_threads()
      case "read_agent_thread": return threadTools.read_agent_thread(a)
      case "post_to_thread": return threadTools.post_to_thread(a)
      case "send_agent_message": return threadTools.send_agent_message(a)
      case "check_agent_messages": return threadTools.check_agent_messages(a)
      case "list_agents": return threadTools.list_agents()

      case "run_subagent": return await subagentTools().run_subagent(a)
      case "run_subagent_async": return subagentTools().run_subagent_async(a)
      case "poll_subagent": return subagentTools().poll_subagent(a)
      case "list_subagents": return subagentTools().list_subagents()
      case "cancel_subagent_job": return subagentTools().cancel_subagent_job(a)

      // Geriye dönük mini adları
      case "view_file": return toolReadFile({ file_path: a.AbsolutePath || a.file_path || a.path, start_line: a.StartLine, end_line: a.EndLine }, cwd)
      case "list_dir": return toolListDirectory({ directory_path: a.SearchDirectory || a.DirectoryPath || a.path || cwd }, cwd)

      default:
        return `Hata: Bilinmeyen araç "${toolName}". Desteklenen: ${SWEET_TOOL_DEFS.map(d => d.function.name).join(", ")}.`
    }
  } catch (e: any) {
    return `HATA (${toolName}): ${e instanceof Error ? e.message : String(e)}`
  }
}

export { SWEET_TOOL_DEFS }
