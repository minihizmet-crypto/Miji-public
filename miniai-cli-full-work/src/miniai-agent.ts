// Mini AI Agent - Antigravity Agent Loop & Autonomous ReAct Engine
// Ported & Enhanced with Antigravity Tooling, Self-Healing & Precision Editing

import fs from "fs"
import path from "path"
import { execSync } from "child_process"
import { executeAnyTool } from "./tools.js"
import { executeSweetTool, SWEET_TOOL_DEFS } from "./sweet-tools.js"
import { runAgent, type AgentEvent } from "./agent/core.js"
import { chatWithTools, type ToolDef, type Message } from "./api.js"

// ── Antigravity Tool Definitions (OpenAI Function Calling Schema) ────────
const LEGACY_AGENT_TOOLS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "run_command",
      description: "Shell/terminal komutu çalıştırır. Derleme, test, git işlemleri, paket yönetimi ve terminal komutları için kullanın. (Takma ad: bash)",
      parameters: {
        type: "object",
        properties: {
          CommandLine: { type: "string", description: "Çalıştırılacak tam komut (Örn: npm test, git status, python3 main.py)" },
          Cwd: { type: "string", description: "Komutun çalıştırılacağı çalışma dizini (İsteğe bağlı, varsayılan proje kökü)" },
          Timeout: { type: "number", description: "Milisaniye cinsinden zaman aşımı (Varsayılan 60000ms)" }
        },
        required: ["CommandLine"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "view_file",
      description: "Belirtilen dosyanın içeriğini satır numaralarıyla görüntüler. Büyük dosyalarda StartLine ve EndLine aralığı verin. (Takma ad: view)",
      parameters: {
        type: "object",
        properties: {
          AbsolutePath: { type: "string", description: "Görüntülenecek dosyanın yolu (göreceli veya mutlak)" },
          StartLine: { type: "number", description: "Görüntülemeye başlanacak satır numarası (1-indeksli)" },
          EndLine: { type: "number", description: "Görüntülenecek son satır numarası (1-indeksli, dahil)" }
        },
        required: ["AbsolutePath"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "replace_file_content",
      description: "Mevcut bir dosyada belirli bir kod bloğunu hassas şekilde yenisiyle değiştirir. Bir dosyayı küçük düzenlemeler için tamamen baştan yazmayın, bunu kullanın! (Takma ad: edit)",
      parameters: {
        type: "object",
        properties: {
          TargetFile: { type: "string", description: "Değiştirilecek dosya yolu" },
          TargetContent: { type: "string", description: "Değiştirilecek tam eski kod bloğu (satırlar ve boşluklar birebir eşleşmelidir)" },
          ReplacementContent: { type: "string", description: "Hedef kod bloğunun yerine geçecek yeni kod" },
          StartLine: { type: "number", description: "İsteğe bağlı: Hedef bloğun arandığı başlangıç satırı" },
          EndLine: { type: "number", description: "İsteğe bağlı: Hedef bloğun arandığı bitiş satırı" },
          AllowMultiple: { type: "boolean", description: "Eğer true ise dosyada birden fazla geçen tüm eşleşmeleri değiştirir" }
        },
        required: ["TargetFile", "TargetContent", "ReplacementContent"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "write_to_file",
      description: "Yeni bir dosya oluşturur veya mevcut dosyanın tamamını üzerine yazar. (Takma ad: write)",
      parameters: {
        type: "object",
        properties: {
          TargetFile: { type: "string", description: "Oluşturulacak veya yazılacak dosya yolu" },
          CodeContent: { type: "string", description: "Dosyaya yazılacak tam içerik" },
          Overwrite: { type: "boolean", description: "Eğer dosya zaten varsa üzerine yazmak için true yapın" }
        },
        required: ["TargetFile", "CodeContent", "Overwrite"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "grep_search",
      description: "Proje dizini içerisindeki dosyalarda metin veya regex araması yapar. Eşleşen dosya adlarını ve satır numaralarını döner. (Takma ad: grep)",
      parameters: {
        type: "object",
        properties: {
          Query: { type: "string", description: "Aranacak metin veya regex deseni" },
          SearchPath: { type: "string", description: "Aramanın yapılacağı dizin veya dosya (Varsayılan proje kökü)" },
          CaseInsensitive: { type: "boolean", description: "Büyük/küçük harf duyarsız arama (Varsayılan true)" },
          IsRegex: { type: "boolean", description: "Query değerini regex olarak kabul et" },
          Includes: { type: "string", description: "Yalnızca eşleşen dosyaları filtrele (Örn: *.ts, *.py)" }
        },
        required: ["Query"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "find_by_name",
      description: "Dosya veya dizin adlarını glob deseniyle arar. (Takma ad: glob / find)",
      parameters: {
        type: "object",
        properties: {
          Pattern: { type: "string", description: "Aranacak dosya adı deseni (Örn: *.tsx, *config*, package.json)" },
          SearchDirectory: { type: "string", description: "Arama yapılacak dizin" },
          MaxDepth: { type: "number", description: "Maksimum arama derinliği (Varsayılan 6)" },
          Type: { type: "string", enum: ["file", "directory", "any"], description: "Dosya türü filtresi" }
        },
        required: ["Pattern"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "list_dir",
      description: "Bir dizinin içeriğini, dosya türlerini, boyutlarını ve alt öğe sayılarını listeler. (Takma ad: ls)",
      parameters: {
        type: "object",
        properties: {
          DirectoryPath: { type: "string", description: "İncelenecek dizin yolu" }
        },
        required: ["DirectoryPath"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "fetch",
      description: "Bir web URL'sinin içeriğini HTTP ile indirir ve okur.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "İndirilecek URL adresi" }
        },
        required: ["url"]
      }
    }
  }
]

// ── Sweet uyumlu tam araç seti (31 araç) ─────────────────────────────────────
export const AGENT_TOOLS: any[] = SWEET_TOOL_DEFS

export function buildSystemPrompt(root: string): string {
  return `You are Antigravity, an elite autonomous AI Software Engineering Agent running natively in the user's terminal environment.

## 🎯 CORE BEHAVIOR & EFFICIENCY PRINCIPLES

1. **Be Extremely Direct and Fast**:
   - If a task is simple (like listing files, reading a small file, or answering a general question), execute it in the **MINIMUM number of steps** (ideally 1 step).
   - DO NOT write long, verbose planning thoughts for simple tasks. Keep your internal thinking extremely brief (1-2 sentences max).
   - Stop and exit the loop immediately as soon as you have gathered the answer or completed the action.

2. **Reasoning & Planning (ReAct)**:
   - For complex multi-file debugging or code refactoring, reason clearly before acting, but keep it structured and concise.

3. **Thorough Exploration & Investigation**:
   - NEVER guess file paths. Use 'find_by_name' or 'list_dir' to locate files.
   - Use 'view_file' to read files before editing.

4. **Surgical Precision Code Modifications**:
   - Prefer 'replace_file_content' for making focused modifications to existing files.

5. **Self-Healing & Verification**:
   - If a command or tool fails, analyze the output and correct it silently. Verify with 'run_command'.

Working Directory: ${root}
`
}

// ── Context Truncation & Compaction ────────────────────────────────────

function compactHistory(history: Message[]): Message[] {
  if (history.length <= 16) return history

  return history.map((msg, idx) => {
    if (idx < 2 || idx >= history.length - 6) return msg

    if (msg.role === "tool" && typeof msg.content === "string" && msg.content.length > 500) {
      return {
        ...msg,
        content: msg.content.slice(0, 300) + "\n\n... [Önceki adım çıktısı token tasarrufu için özetlendi] ..."
      }
    }
    return msg
  })
}

// ── Agent Loop (Autonomous Multi-Step Execution) ────────────────────────

export async function legacyRunAgentLoop(
  model: string,
  input: string | Message[],
  cwd: string,
  maxSteps = 30,
  onEvent: (event: { type: string; data: any }) => void
): Promise<{ text: string; usage?: any }> {
  const systemPrompt = buildSystemPrompt(cwd)
  let history: Message[] = [
    { role: "user", content: systemPrompt },
  ]

  if (typeof input === "string") {
    history.push({ role: "user", content: input })
    onEvent({ type: "task_start", data: { task: input } })
  } else {
    for (const m of input) {
      history.push(m)
    }
    const lastUser = input.filter(m => m.role === "user").pop()?.content || ""
    onEvent({ type: "task_start", data: { task: lastUser } })
  }

  let finalResponse = ""
  let finalUsage = null

  for (let step = 0; step < maxSteps; step++) {
    const stepStartTime = Date.now()
    onEvent({ type: "step", data: { step: step + 1, maxSteps } })

    history = compactHistory(history)

    let result: any
    try {
      result = await chatWithTools(model, history, AGENT_TOOLS)
      if (result.usage) finalUsage = result.usage
    } catch (e: any) {
      onEvent({ type: "error", data: { message: `API Bağlantı Hatası: ${e.message}` } })
      break
    }

    const durationMs = Date.now() - stepStartTime

    // Modelin düşüncesini (Thinking / Reason) yayınla
    if (result.text && result.text.trim()) {
      onEvent({
        type: "thinking",
        data: {
          text: result.text.trim(),
          durationMs,
          tokens: result.usage?.tokens?.completion_tokens || null
        }
      })
    }

    // Araç çağrısı yoksa = Model doğrudan yanıt verdi (sohbet veya nihai cevap)
    if (!result.toolCalls || result.toolCalls.length === 0) {
      finalResponse = result.text || ""
      if (finalResponse.trim()) {
        onEvent({ type: "response", data: { text: finalResponse.trim() } })
      }
      break
    }

    // 1. Standart OpenAI / Function Calling formatı: Tek asistan mesajında tüm tool_calls
    history.push({
      role: "assistant",
      content: result.text || null,
      tool_calls: result.toolCalls.map((tc: any) => ({
        id: tc.id || `call_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        type: "function",
        function: {
          name: tc.name,
          arguments: typeof tc.arguments === "string" ? tc.arguments : JSON.stringify(tc.arguments || {})
        }
      }))
    })

    // 2. Her bir araç çağrısını sırayla çalıştır ve çıktıları ekle
    for (const tc of result.toolCalls) {
      const toolName = tc.name
      const args = tc.arguments || {}
      const callId = tc.id || ""

      onEvent({ type: "tool_call", data: { name: toolName, args } })

      const tStart = Date.now()
      const output = await executeSweetTool(toolName, args, cwd)
      const tDuration = Date.now() - tStart

      onEvent({ type: "tool_result", data: { name: toolName, output: output.slice(0, 3000), durationMs: tDuration } })

      history.push({
        role: "tool",
        tool_call_id: callId,
        content: output.slice(0, 15000)
      })
    }
  }

  onEvent({ type: "task_complete", data: { response: finalResponse } })
  return { text: finalResponse, usage: finalUsage }
}

// ── Proje İnceleme ve Git Yardımcıları ──────────────────────────────────

export function mapProject(root: string, depth = 0, maxDepth = 4): string {
  if (depth > maxDepth) return ""
  let out = ""
  const IGNORE = new Set([".git", "node_modules", "dist", "build", ".miniai-backups", ".cache"])
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(root, { withFileTypes: true })
  } catch {
    return ""
  }

  entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1
    if (!a.isDirectory() && b.isDirectory()) return 1
    return a.name.localeCompare(b.name)
  })

  for (const e of entries) {
    if (IGNORE.has(e.name) || e.name.startsWith(".")) continue
    const indent = "  ".repeat(depth)
    if (e.isDirectory()) {
      out += `${indent}${e.name}/\n`
      out += mapProject(path.join(root, e.name), depth + 1, maxDepth)
    } else {
      out += `${indent}${e.name}\n`
    }
  }
  return out
}

export function collectContext(root: string): string {
  const files: string[] = []
  const textExts = new Set([".ts", ".tsx", ".js", ".jsx", ".py", ".go", ".rs", ".css", ".html", ".json", ".md", ".yaml", ".yml", ".sh"])
  
  function walk(dir: string) {
    let entries: fs.Dirent[]
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (e.name.startsWith(".") || e.name === "node_modules" || e.name === "dist" || e.name === ".miniai-backups") continue
      const full = path.join(dir, e.name)
      if (e.isDirectory()) walk(full)
      else if (textExts.has(path.extname(full))) files.push(full)
    }
  }

  walk(root)
  let ctx = ""
  for (const f of files.slice(0, 30)) {
    try {
      const content = fs.readFileSync(f, "utf8").slice(0, 8192)
      ctx += `\n--- ${path.relative(root, f)} ---\n${content}\n`
    } catch {}
  }
  return ctx
}

export function gitDiff(root: string): string {
  try {
    return execSync("git diff", { cwd: root, encoding: "utf8" }) || "(Değişiklik yok)"
  } catch {
    return "(Git deposu değil veya değişiklik yok)"
  }
}

export function gitStatus(root: string): string {
  try {
    return execSync("git status --short", { cwd: root, encoding: "utf8" }) || "(Çalışma alanı temiz)"
  } catch {
    return ""
  }
}

// ── Gerçek ajan çekirdeği (planla→uygula→doğrula→kurtar→hatırla) ──────────────
export async function runAgentLoop(
  model: string,
  input: string | Message[],
  cwd: string,
  maxSteps = 30,
  onEvent: (event: { type: string; data: any }) => void = () => {},
  signal?: AbortSignal,
  approve?: (edit: { tool: string; path: string; args: any }) => Promise<boolean>,
): Promise<{ text: string; usage?: any; verified?: boolean; rounds?: number }> {
  const history = typeof input === "string" ? undefined : input
  const task = typeof input === "string"
    ? input
    : (input.filter(m => m.role === "user").pop()?.content as string) || ""
  const res = await runAgent({ model, task, cwd, history, maxSteps, maxRounds: 3, signal, approve, onEvent: onEvent as (e: AgentEvent) => void })
  return { text: res.text, usage: res.usage, verified: res.verified, rounds: res.rounds }
}
