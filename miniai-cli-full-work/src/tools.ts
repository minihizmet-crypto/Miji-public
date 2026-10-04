// Mini AI Tools - Antigravity Agent Tooling Engine
// Tools: run_command, view_file, replace_file_content, write_to_file, grep_search, find_by_name, list_dir, fetch

import { execSync } from "child_process"
import fs from "fs"
import path from "path"

const MAX_OUTPUT = 45000
const MAX_READ_SIZE = 500 * 1024
const DEFAULT_READ_LIMIT = 800
const MAX_LINE_LENGTH = 2500
const DEFAULT_TIMEOUT = 60000
const MAX_TIMEOUT = 600000

export function safePath(p: string, root: string): string {
  if (!p) return root
  if (path.isAbsolute(p)) {
    return path.normalize(p)
  }
  return path.normalize(path.resolve(root, p))
}

function truncateOutput(content: string, maxLen = MAX_OUTPUT): string {
  if (!content) return ""
  if (content.length <= maxLen) return content
  const half = Math.floor(maxLen / 2)
  const truncatedLines = content.slice(half, -half).split("\n").length
  return (
    content.slice(0, half) +
    `\n\n... [${truncatedLines} satır / ${(content.length - maxLen)} bayt kısaltıldı] ...\n\n` +
    content.slice(-half)
  )
}

function createBackup(absPath: string, root: string): void {
  try {
    if (!fs.existsSync(absPath)) return
    const rel = path.relative(root, absPath).replace(/[\\/]/g, "_")
    const backupDir = path.join(root, ".miniai-backups")
    fs.mkdirSync(backupDir, { recursive: true })
    const backupPath = path.join(backupDir, `${rel}.${Date.now()}.bak`)
    fs.copyFileSync(absPath, backupPath)
  } catch {}
}

// ── 1. run_command (Shell Execution) ───────────────────────────────────

export type RunCommandParams = {
  command?: string
  CommandLine?: string
  command_line?: string
  cwd?: string
  Cwd?: string
  timeout?: number
  Timeout?: number
}

export async function execRunCommand(params: RunCommandParams, defaultCwd: string): Promise<string> {
  const cmd = params.CommandLine || params.command || params.command_line
  if (!cmd || !cmd.trim()) throw new Error("CommandLine parametresi boş olamaz")

  const targetCwd = safePath(params.Cwd || params.cwd || defaultCwd, defaultCwd)
  const timeout = Math.min(params.Timeout || params.timeout || DEFAULT_TIMEOUT, MAX_TIMEOUT)

  return new Promise((resolve) => {
    const { spawn } = require("child_process")
    const proc = spawn("bash", ["-c", cmd], {
      cwd: targetCwd,
      env: { ...process.env, PAGER: "cat", CI: "true" },
      stdio: ["pipe", "pipe", "pipe"],
    })

    let stdout = ""
    let stderr = ""

    proc.stdout?.on("data", (d: Buffer) => { stdout += d.toString() })
    proc.stderr?.on("data", (d: Buffer) => { stderr += d.toString() })

    const timer = setTimeout(() => {
      proc.kill("SIGTERM")
      resolve(truncateOutput(`Exit Code: 1\nError: Zaman aşımı (${timeout}ms)\n${stdout}\n${stderr}`))
    }, timeout)

    proc.on("close", (code: number | null) => {
      clearTimeout(timer)
      const exitCode = code ?? 1
      const outStr = stdout.trim()
      const errStr = stderr.trim()

      if (exitCode === 0) {
        resolve(truncateOutput(`Exit Code: 0\nOutput:\n${outStr || "(Çıktı yok - başarıyla tamamlandı)"}`))
      } else {
        let out = `Exit Code: ${exitCode}\n`
        if (outStr) out += `Stdout:\n${outStr}\n`
        if (errStr) out += `Stderr:\n${errStr}\n`
        if (!outStr && !errStr) out += `Error: Komut başarısız oldu\n`
        resolve(truncateOutput(out))
      }
    })

    proc.on("error", (e: Error) => {
      clearTimeout(timer)
      resolve(`Exit Code: 1\nError: ${e.message}`)
    })
  })
}

// ── 2. view_file (Precise File Viewer) ──────────────────────────────────

export type ViewFileParams = {
  file_path?: string
  AbsolutePath?: string
  path?: string
  StartLine?: number
  start_line?: number
  offset?: number
  EndLine?: number
  end_line?: number
  limit?: number
}

export function execViewFile(params: ViewFileParams, defaultCwd: string): string {
  const rawPath = params.AbsolutePath || params.file_path || params.path
  if (!rawPath) throw new Error("AbsolutePath / file_path parametresi gerekli")
  
  const abs = safePath(rawPath, defaultCwd)
  if (!fs.existsSync(abs)) throw new Error(`Dosya bulunamadı: ${rawPath}`)
  
  const stat = fs.statSync(abs)
  if (stat.isDirectory()) throw new Error(`Belirtilen yol bir dizin, dosya değil: ${rawPath}`)
  if (stat.size > MAX_READ_SIZE) throw new Error(`Dosya boyutu çok büyük: ${Math.round(stat.size / 1024)}KB (Maksimum ${Math.round(MAX_READ_SIZE / 1024)}KB)`)

  const content = fs.readFileSync(abs, "utf8")
  const lines = content.split(/\r?\n/)
  const totalLines = lines.length

  let startLine = 1
  if (params.StartLine !== undefined) startLine = params.StartLine
  else if (params.start_line !== undefined) startLine = params.start_line
  else if (params.offset !== undefined) startLine = params.offset + 1

  let endLine = totalLines
  if (params.EndLine !== undefined) endLine = params.EndLine
  else if (params.end_line !== undefined) endLine = params.end_line
  else if (params.limit !== undefined) endLine = Math.min(totalLines, startLine + params.limit - 1)

  startLine = Math.max(1, Math.min(startLine, totalLines))
  endLine = Math.max(startLine, Math.min(endLine, totalLines))

  if (endLine - startLine + 1 > DEFAULT_READ_LIMIT) {
    endLine = startLine + DEFAULT_READ_LIMIT - 1
  }

  const rel = path.relative(defaultCwd, abs) || path.basename(abs)
  let out = `File: ${rel}\nTotal Lines: ${totalLines} | Showing lines ${startLine} to ${endLine}\n\n`

  for (let i = startLine; i <= endLine; i++) {
    const lineContent = lines[i - 1]
    const truncatedLine = lineContent.length > MAX_LINE_LENGTH ? lineContent.slice(0, MAX_LINE_LENGTH) + "..." : lineContent
    out += `${String(i).padStart(6, " ")}: ${truncatedLine}\n`
  }

  if (endLine < totalLines) {
    out += `\n[Not: Dosya devam ediyor. Kalan satırları görmek için StartLine: ${endLine + 1} belirtin.]`
  }

  return truncateOutput(out)
}

// ── 3. replace_file_content (Precise Chunk Replacement) ────────────────

export type ReplaceContentParams = {
  TargetFile?: string
  file_path?: string
  path?: string
  TargetContent?: string
  old_text?: string
  ReplacementContent?: string
  new_text?: string
  StartLine?: number
  start_line?: number
  EndLine?: number
  end_line?: number
  AllowMultiple?: boolean
  edits?: Array<{ oldText?: string; old_text?: string; newText?: string; new_text?: string }>
}

export function execReplaceFileContent(params: ReplaceContentParams, defaultCwd: string): string {
  const rawPath = params.TargetFile || params.file_path || params.path
  if (!rawPath) throw new Error("TargetFile / file_path parametresi gerekli")

  const abs = safePath(rawPath, defaultCwd)
  if (!fs.existsSync(abs)) throw new Error(`Hedef dosya bulunamadı: ${rawPath}`)

  let fileContent = fs.readFileSync(abs, "utf8")
  createBackup(abs, defaultCwd)

  if (params.edits && Array.isArray(params.edits)) {
    let replacedCount = 0
    for (const edit of params.edits) {
      const target = edit.oldText || edit.old_text
      const repl = edit.newText !== undefined ? edit.newText : (edit.new_text !== undefined ? edit.new_text : "")
      if (!target) continue
      if (!fileContent.includes(target)) {
        throw new Error(`Hedef metin dosyada bulunamadı:\n${target.slice(0, 100)}`)
      }
      fileContent = fileContent.split(target).join(repl)
      replacedCount++
    }
    fs.writeFileSync(abs, fileContent, "utf8")
    return `Başarıyla ${replacedCount} değişiklik uygulandı: ${rawPath}`
  }

  const targetContent = params.TargetContent !== undefined ? params.TargetContent : params.old_text
  const replacementContent = params.ReplacementContent !== undefined ? params.ReplacementContent : params.new_text

  if (targetContent === undefined || replacementContent === undefined) {
    throw new Error("TargetContent (old_text) ve ReplacementContent (new_text) parametreleri gereklidir.")
  }

  const lines = fileContent.split(/\r?\n/)
  const startLine = params.StartLine || params.start_line
  const endLine = params.EndLine || params.end_line

  if (startLine !== undefined && endLine !== undefined) {
    const sIdx = Math.max(0, startLine - 1)
    const eIdx = Math.min(lines.length, endLine)
    const subChunk = lines.slice(sIdx, eIdx).join("\n")

    if (!subChunk.includes(targetContent)) {
      throw new Error(
        `Belirtilen satır aralığında (${startLine}-${endLine}) TargetContent bulunamadı.\n` +
        `Mevcut aralık içeriği:\n${subChunk.slice(0, 200)}`
      )
    }

    const replacedChunk = subChunk.replace(targetContent, replacementContent)
    const newLines = [...lines.slice(0, sIdx), ...replacedChunk.split(/\r?\n/), ...lines.slice(eIdx)]
    fs.writeFileSync(abs, newLines.join("\n"), "utf8")
    return `Başarıyla güncellendi: ${rawPath} (Satırlar ${startLine}-${endLine})`
  }

  if (!fileContent.includes(targetContent)) {
    throw new Error(`TargetContent dosya içerisinde bulunamadı. Lütfen view_file ile satırları kontrol edin.`)
  }

  const occurrences = fileContent.split(targetContent).length - 1
  if (occurrences > 1 && !params.AllowMultiple) {
    throw new Error(`TargetContent dosyada birden fazla (${occurrences} kez) geçiyor. StartLine/EndLine belirtin veya AllowMultiple: true yapın.`)
  }

  if (params.AllowMultiple) {
    fileContent = fileContent.split(targetContent).join(replacementContent)
  } else {
    fileContent = fileContent.replace(targetContent, replacementContent)
  }

  fs.writeFileSync(abs, fileContent, "utf8")
  return `Başarıyla güncellendi: ${rawPath} (${occurrences} eşleşme değiştirildi)`
}

// ── 4. write_to_file (Create or Overwrite File) ─────────────────────────

export type WriteToFileParams = {
  TargetFile?: string
  file_path?: string
  path?: string
  CodeContent?: string
  content?: string
  Overwrite?: boolean
  overwrite?: boolean
}

export function execWriteToFile(params: WriteToFileParams, defaultCwd: string): string {
  const rawPath = params.TargetFile || params.file_path || params.path
  if (!rawPath) throw new Error("TargetFile / file_path parametresi gerekli")

  const content = params.CodeContent !== undefined ? params.CodeContent : params.content
  if (content === undefined) throw new Error("CodeContent / content parametresi gerekli")

  const abs = safePath(rawPath, defaultCwd)
  const isOverwrite = params.Overwrite || params.overwrite || false

  if (fs.existsSync(abs) && !isOverwrite) {
    throw new Error(`Dosya zaten mevcut: ${rawPath}. Üzerine yazmak için Overwrite: true belirtin.`)
  }

  createBackup(abs, defaultCwd)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, content, "utf8")

  const size = Buffer.byteLength(content, "utf8")
  return `Dosya başarıyla yazıldı: ${rawPath} (${size} bayt)`
}

// ── 5. grep_search (Fast Code & Regex Search) ──────────────────────────

export type GrepSearchParams = {
  SearchPath?: string
  path?: string
  Query?: string
  pattern?: string
  CaseInsensitive?: boolean
  IsRegex?: boolean
  literal_text?: boolean
  Includes?: string | string[]
  include?: string
}

export function execGrepSearch(params: GrepSearchParams, defaultCwd: string): string {
  const query = params.Query || params.pattern
  if (!query) throw new Error("Query / pattern parametresi gerekli")

  const searchPath = safePath(params.SearchPath || params.path || defaultCwd, defaultCwd)
  const isCaseInsensitive = params.CaseInsensitive !== false
  const isRegex = params.IsRegex || false

  try {
    let grepArgs = "-rn"
    if (isCaseInsensitive) grepArgs += "i"
    if (!isRegex) grepArgs += "F"

    const excludeFlags = "--exclude-dir=.git --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.miniai-backups"
    let includeFlag = ""
    const incl = params.Includes || params.include
    if (incl) {
      const list = Array.isArray(incl) ? incl : [incl]
      includeFlag = list.map(i => `--include=${JSON.stringify(i)}`).join(" ")
    }

    const cmd = `grep ${grepArgs} ${excludeFlags} ${includeFlag} ${JSON.stringify(query)} ${JSON.stringify(searchPath)} 2>/dev/null | head -n 60`
    const output = execSync(cmd, { cwd: defaultCwd, encoding: "utf8", timeout: 15000 }).trim()

    if (!output) return `Eşleşme bulunamadı: "${query}" (${path.relative(defaultCwd, searchPath) || "."})`
    return truncateOutput(`grep_search sonuçları ("${query}"):\n\n${output}`)
  } catch (e: any) {
    return `Eşleşme bulunamadı veya arama hatası: "${query}"`
  }
}

// ── 6. find_by_name (File and Directory Finder) ────────────────────────

export type FindByNameParams = {
  SearchDirectory?: string
  path?: string
  Pattern?: string
  pattern?: string
  MaxDepth?: number
  Type?: "file" | "directory" | "any"
  Extensions?: string[]
}

export function execFindByName(params: FindByNameParams, defaultCwd: string): string {
  const pattern = params.Pattern || params.pattern || "*"
  const searchDir = safePath(params.SearchDirectory || params.path || defaultCwd, defaultCwd)
  const maxDepth = params.MaxDepth || 6
  const typeFilter = params.Type || "any"

  try {
    let typeFlag = ""
    if (typeFilter === "file") typeFlag = "-type f"
    else if (typeFilter === "directory") typeFlag = "-type d"

    let extPattern = ""
    if (params.Extensions && params.Extensions.length > 0) {
      const extList = params.Extensions.map(e => `-name "*.${e.replace(/^\./, "")}"`).join(" -o ")
      extPattern = `\\( ${extList} \\)`
    }

    const cmd = `find ${JSON.stringify(searchDir)} -maxdepth ${maxDepth} -not -path '*/.git*' -not -path '*/node_modules*' -not -path '*/dist*' ${typeFlag} -name ${JSON.stringify(pattern)} ${extPattern} 2>/dev/null | head -n 80`
    const output = execSync(cmd, { cwd: defaultCwd, encoding: "utf8", timeout: 15000 }).trim()

    if (!output) return `Eşleşen dosya/dizin bulunamadı: Pattern "${pattern}"`
    
    const lines = output.split("\n")
    const relPaths = lines.map(p => path.relative(defaultCwd, p) || ".")
    return truncateOutput(`Bulunan dosyalar (${relPaths.length} eşleşme):\n` + relPaths.join("\n"))
  } catch {
    return `Arama başarısız: "${pattern}"`
  }
}

// ── 7. list_dir (Directory Inspector) ──────────────────────────────────

export type ListDirParams = {
  DirectoryPath?: string
  path?: string
}

export function execListDir(params: ListDirParams, defaultCwd: string): string {
  const dirPath = safePath(params.DirectoryPath || params.path || defaultCwd, defaultCwd)
  if (!fs.existsSync(dirPath)) throw new Error(`Dizin bulunamadı: ${dirPath}`)

  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true })
  } catch (e: any) {
    throw new Error(`Dizin okunamadı: ${e.message}`)
  }

  const ignoreList = new Set([".git", "node_modules", "dist", ".miniai-backups"])
  const items = entries.filter(e => !ignoreList.has(e.name))

  let out = `Directory: ${path.relative(defaultCwd, dirPath) || "."}/\nTotal items: ${items.length}\n\n`

  for (const item of items) {
    const full = path.join(dirPath, item.name)
    let info = ""
    try {
      if (item.isDirectory()) {
        const childCount = fs.readdirSync(full).length
        info = `[DIR]  ${item.name}/ (${childCount} öğe)`
      } else {
        const stat = fs.statSync(full)
        info = `[FILE] ${item.name} (${stat.size} bayt)`
      }
    } catch {
      info = `${item.isDirectory() ? "[DIR]" : "[FILE]"} ${item.name}`
    }
    out += `  ${info}\n`
  }

  return truncateOutput(out)
}

// ── 8. fetch (URL Content Fetcher) ─────────────────────────────────────

export function execFetch(params: { url: string }, defaultCwd: string): string {
  if (!params.url) throw new Error("url parametresi gerekli")
  try {
    const out = execSync(`curl -sL ${JSON.stringify(params.url)} | head -c 40000`, {
      cwd: defaultCwd,
      encoding: "utf8",
      timeout: 30000,
    })
    return truncateOutput(out || "(Boş yanıt)")
  } catch (e: any) {
    throw new Error(`Fetch başarısız: ${e.message}`)
  }
}

// ── Universal Tool Dispatcher ──────────────────────────────────────────

export async function executeAnyTool(toolName: string, args: Record<string, any>, cwd: string): Promise<string> {
  const normName = toolName.toLowerCase().replace(/[-_]/g, "")

  try {
    switch (normName) {
      case "runcommand":
      case "bash":
      case "shell":
      case "cmd":
        return await execRunCommand(args, cwd)

      case "viewfile":
      case "view":
      case "read":
      case "readfile":
      case "cat":
        return execViewFile(args, cwd)

      case "replacefilecontent":
      case "edit":
      case "editfile":
      case "replace":
        return execReplaceFileContent(args, cwd)

      case "writetofile":
      case "write":
      case "createfile":
        return execWriteToFile(args, cwd)

      case "grepsearch":
      case "grep":
      case "search":
        return execGrepSearch(args, cwd)

      case "findbyname":
      case "glob":
      case "find":
        return execFindByName(args, cwd)

      case "listdir":
      case "ls":
      case "list":
        return execListDir(args, cwd)

      case "fetch":
      case "readurl":
      case "curl":
        return execFetch(args as any, cwd)

      default:
        return `Hata: Bilinmeyen araç "${toolName}". Desteklenenler: run_command, view_file, replace_file_content, write_to_file, grep_search, find_by_name, list_dir, fetch.`
    }
  } catch (e: any) {
    return `HATA (${toolName}): ${e instanceof Error ? e.message : String(e)}`
  }
}

// Geriye dönük uyumluluk takma adları (Aliases)
export const execBash = (p: any, cwd: string) => execRunCommand(p, cwd)
export const execBashSync = (cmd: string, cwd: string) => execRunCommand({ CommandLine: cmd }, cwd)
export const execView = (p: any, cwd: string) => execViewFile(p, cwd)
export const execWriteTool = (p: any, cwd: string) => execWriteToFile(p, cwd)
export const execEditTool = (p: any, cwd: string) => execReplaceFileContent(p, cwd)
export const execGrep = (p: any, cwd: string) => execGrepSearch(p, cwd)
export const execLs = (p: any, cwd: string) => execListDir(p, cwd)
export const execGlob = (p: any, cwd: string) => execFindByName(p, cwd)

