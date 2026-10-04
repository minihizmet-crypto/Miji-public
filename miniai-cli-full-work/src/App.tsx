import React, { useState, useEffect, useCallback, useRef } from "react"
import { Box, Text, useInput, useApp, useStdout } from "ink"
import fsDbg from "fs"
import { runAgentLoop, AGENT_TOOLS, mapProject, collectContext, gitDiff, gitStatus } from "./miniai-agent.js"
import { chat, chatWithTools, getModels, DEFAULT_MODEL, modelLabel, type Message, type UsageInfo } from "./api.js"
import { VERSION } from "./logo.js"
import {
  getAllSessions, createSession, addMessage, deleteSession,
  shouldShowLoginPrompt, markLoginPromptShown,
  type Session,
} from "./local-history.js"
import {
  getAuthState, clearTokens, isLoggedIn, formatUser, getLoginUrl,
} from "./google-auth.js"

// Ham ANSI ekran silme Ink ciktisiyla cakisip titreme yapiyordu; artik Ink yonetir.
function clearScreen() { /* no-op: Ink ekrani yonetir */ }

const LOGO_LINES = [
  "█▀█▀█  █  █▄  █  █      ▄▀█  █",
  "█ █ █  █  █ █ █  █     █▀▀█  █",
  "█   █  █  █  ██  █     █  █  █",
  "▀   ▀  ▀  ▀   ▀  ▀▀▀▀  ▀  ▀  ▀",
]

const HELP_TEXT = `Mini AI v${VERSION} — Komutlar

Sohbet:
  Enter          Mesaj gönder
  Escape         Ana ekrana dön / çık
  Ctrl+C         Çık

Slash komutları:
  /help          Bu yardımı göster
  /model         Model seç (↑↓ Enter)
  /models        Model listesini göster
  /map           Proje dosya ağacını göster
  /analyze       Projeyi AI ile analiz et
  /diff          git diff göster
  /status        git status göster
  /undo          Son Mini AI değişikliğini geri al
  /compact       Sohbeti özetle
  /new           Yeni sohbet başlat
  /resume        Önceki sohbeti yükle (↑↓ Enter)
  /login         Google ile giriş yap
  /logout        Çıkış yap
  /clear         Sohbeti temizle
  /settings      Ayarları göster
  /version       Sürümü göster
  /exit          Çık`

// ── Model menüsü ──────────────────────────────────────────────────────────────
function ModelMenu({ models, current, onSelect, onCancel }: {
  models: Array<{ id: string; provider: string }>
  current: string
  onSelect: (m: string) => void
  onCancel: () => void
}) {
  const [idx, setIdx] = useState(() => Math.max(0, models.findIndex(m => m.id === current)))
  useInput((_, key) => {
    if (key.upArrow) setIdx(i => Math.max(0, i - 1))
    else if (key.downArrow) setIdx(i => Math.min(models.length - 1, i + 1))
    else if (key.return) onSelect(models[idx].id)
    else if (key.escape) onCancel()
  })
  return (
    <Box flexDirection="column" paddingLeft={2} paddingTop={1}>
      <Text color="gray">Model seç  ↑↓ gezin · Enter seç · Esc iptal</Text>
      <Box height={1} />
      {models.map((m, i) => (
        <Box key={m.id + "-" + i} flexDirection="row" gap={1}>
          <Text color={i === idx ? "cyan" : "gray"}>{i === idx ? "❯" : " "}</Text>
          <Text color={i === idx ? "white" : "gray"}>{m.id}</Text>
          <Text color={m.provider === "groq" ? "magenta" : "blue"}>{m.provider}</Text>
        </Box>
      ))}
    </Box>
  )
}

// ── Onay diyaloğu ─────────────────────────────────────────────────────────────
function ConfirmDialog({ message, onYes, onNo }: { message: string; onYes: () => void; onNo: () => void }) {
  useInput((ch) => {
    if (ch === "e" || ch === "E" || ch === "y" || ch === "Y") onYes()
    else if (ch === "h" || ch === "H" || ch === "n" || ch === "N") onNo()
  })
  return (
    <Box flexDirection="column" paddingLeft={2} paddingTop={1} paddingBottom={1}>
      <Text color="yellow">{message}</Text>
      <Box height={1} />
      <Text><Text color="green">[e]</Text><Text color="gray">vet  </Text><Text color="red">[h]</Text><Text color="gray">ayır</Text></Text>
    </Box>
  )
}

// ── Sohbet geçmişi menüsü ───────────────────────────────────────────────────
function ResumeMenu({ sessions, onSelect, onCancel }: {
  sessions: Session[]
  onSelect: (s: Session) => void
  onCancel: () => void
}) {
  const [idx, setIdx] = useState(0)
  useInput((_, key) => {
    if (key.upArrow) setIdx(i => Math.max(0, i - 1))
    else if (key.downArrow) setIdx(i => Math.min(sessions.length - 1, i + 1))
    else if (key.return) onSelect(sessions[idx])
    else if (key.escape) onCancel()
  })
  if (sessions.length === 0) {
    return (
      <Box flexDirection="column" paddingLeft={2} paddingTop={1}>
        <Text color="gray">Kayıtlı sohbet bulunamadı</Text>
        <Box height={1} />
        <Text color="gray">Esc ile dön</Text>
      </Box>
    )
  }
  const maxTitle = 40
  return (
    <Box flexDirection="column" paddingLeft={2} paddingTop={1}>
      <Text color="gray">Sohbet geçmişi  ↑↓ gezin · Enter yükle · Esc iptal</Text>
      <Box height={1} />
      {sessions.map((s, i) => {
        const date = new Date(s.updatedAt).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
        const title = s.title.length > maxTitle ? s.title.slice(0, maxTitle) + "..." : s.title
        const msgCount = s.messages.length
        return (
          <Box key={s.id} flexDirection="row" gap={1}>
            <Text color={i === idx ? "cyan" : "gray"}>{i === idx ? "❯" : " "}</Text>
            <Text color={i === idx ? "white" : "gray"}>{title}</Text>
            <Text color="gray">({msgCount} msg)</Text>
            <Text color="gray">{date}</Text>
          </Box>
        )
      })}
    </Box>
  )
}

// ── Prompt paneli ─────────────────────────────────────────────────────────────
// Mini AI prompt/index.tsx layout'undan ilham alındı (MIT)
const PromptPanel = React.memo(function PromptPanel({ model, width, loading, onSubmit, active }: {
  model: string; width: number; loading: boolean; onSubmit: (text: string) => void; active: boolean
}) {
  // ⚡ INPUT + imleç ARTIK BURADA: her tuşta App yeniden çizilmez → yazma donması biter.
  const [input, setInput] = useState("")
  const [cursor, setCursor] = useState(true)
  useEffect(() => { const t = setInterval(() => setCursor(c => !c), 500); return () => clearInterval(t) }, [])
  useInput((ch, key) => {
    if (process.env.MINIAI_DEBUG_KEYS) { try { fsDbg.appendFileSync("/tmp/miniai_keys.log", JSON.stringify({ ch, return: !!key.return, active }) + "\n") } catch {} }
    // Enter: key.return VEYA ham \r / \n (pty/terminal farkları için)
    // Giriş bazen tek parça gelebilir ("metin\n") — Enter'ı içinde ara
    if (key.return || (ch && /[\r\n]/.test(ch))) {
      const before = String(ch || "").split(/[\r\n]/)[0]
      const t = (input + before).trim()
      if (t) onSubmit(t)
      setInput("")
      return
    }
    if (key.backspace || key.delete) { setInput(s => s.slice(0, -1)); return }
    if (ch && !key.ctrl && !key.meta) { const clean = String(ch).replace(/[\r\n]/g, ""); if (clean) setInput(s => s + clean) }
  }, { isActive: active })
  const shown = modelLabel(model)
  const shortModel = shown.length > 36 ? "..." + shown.slice(-33) : shown
  return (
    <Box flexDirection="column" width={width}>
      <Box flexDirection="row">
        <Text color="blue">▌</Text>
        <Text color="gray"> </Text>
        {input
          ? <Text color="white">{input}{!loading && cursor ? "█" : ""}</Text>
          : <Text color="gray">Bir sey sor...</Text>}
      </Box>
      <Box flexDirection="row"><Text color="blue">▌</Text></Box>
      <Box flexDirection="row" gap={1}>
        <Text color="blue">▌</Text>
        <Text color="gray"> </Text>
        <Text color="blue">Build</Text>
        <Text color="white">{shortModel}</Text>
      </Box>
      <Box flexDirection="row"><Text color="blue">▌</Text></Box>
      <Box flexDirection="row" width={width}>
        <Text color="blue">▌</Text>
        <Box flexGrow={1} />
        <Text color="gray">ctrl+p </Text><Text color="white">komutlar</Text>
      </Box>
    </Box>
  )
})

// ── Footer ────────────────────────────────────────────────────────────────────
// Mini AI home/footer.tsx layout'undan ilham alındı (MIT)
function Footer({ cwd, cols, usage }: { cwd: string; cols: number; usage: UsageInfo | null }) {
  const maxCwd = Math.max(10, cols - 30)
  const displayCwd = cwd.length > maxCwd ? "..." + cwd.slice(-(maxCwd - 3)) : cwd
  return (
    <Box width="100%" flexDirection="row" justifyContent="space-between"
      paddingLeft={2} paddingRight={2} paddingTop={1} paddingBottom={1}>
      <Box flexDirection="row" gap={2}>
        <Text color="gray">demo</Text>
        <Text color="gray">|</Text>
        <Text color="gray">{displayCwd}</Text>
        {usage && usage.remaining != null && <Text color={usage.remaining < 10 ? "yellow" : "gray"}>{usage.remaining}/{usage.limit} kalan</Text>}
      </Box>
      <Text color="gray">Mini AI v{VERSION}</Text>
    </Box>
  )
}

// ── Live Animated Spinner (Braille) ──────────────────────────────────────────
const Spinner = React.memo(function Spinner({ text }: { text: string }) {
  const [frame, setFrame] = useState(0)
  const frames = ["⡿", "⣟", "⣯", "⣷", "⣾", "⣽", "⣻", "⢿"]

  useEffect(() => {
    const timer = setInterval(() => {
      setFrame(f => (f + 1) % frames.length)
    }, 80)
    return () => clearInterval(timer)
  }, [])

  return (
    <Box flexDirection="row" gap={1}>
      <Text color="cyan">{frames[frame]} </Text>
      <Text color="#00e5ff">{text}</Text>
    </Box>
  )
})

// ── Mesaj listesi (MEMO) ──────────────────────────────────────
// Yazarken App yeniden çizilir; liste değişmediği için bu MEMO bileşen
// yeniden render EDİLMEZ → yazma donması/lag'i biter.
const MessageList = React.memo(function MessageList({ messages }: { messages: Message[] }) {
  const MAX = 30
  const shown = messages.length > MAX ? messages.slice(-MAX) : messages
  const cap = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "\n… (kısaltıldı)" : s)
  return (
    <>
      {messages.length > MAX && <Text color="gray">… {messages.length - MAX} önceki mesaj gizlendi (akıcılık için)</Text>}
      {shown.map((m, i) => (
        <Box key={i} flexDirection="column" marginBottom={m.content?.startsWith("tool_call:") ? 0 : 1}>
          {!m.content ? null : m.role === "user"
            ? <Text color="white" bold>{"> "}{cap(m.content, 2000)}</Text>
            : m.content.startsWith("tool_call:")
            ? (
              <Box flexDirection="row">
                <Text color="cyan">● </Text>
                <Text color="#00e5ff">{m.content.slice(10)} </Text>
                <Text color="#4a5568">(ctrl+o to expand)</Text>
              </Box>
            )
            : m.content.startsWith("thought:")
            ? (
              <Box flexDirection="column" paddingLeft={1} marginTop={1} marginBottom={1}>
                {(() => {
                  const parts = m.content.slice(8).split("\n")
                  const header = parts[0]
                  const body = parts.slice(1).join("\n").trim()
                  return (
                    <>
                      <Box flexDirection="row">
                        <Text color="#888888">▸ </Text>
                        <Text color="#a0aec0" bold>{header} </Text>
                        <Text color="#555555">(ctrl+o to expand)</Text>
                      </Box>
                      {body ? (
                        <Box paddingLeft={2} marginTop={0}>
                          <Text color="#718096">{cap(body, 400)}</Text>
                        </Box>
                      ) : null}
                    </>
                  )
                })()}
              </Box>
            )
            : m.content.startsWith("[sistem]")
              ? <Text color="gray">{cap(m.content, 2000)}</Text>
              : <Text color="white">{cap(m.content, 4000)}</Text>
          }
        </Box>
      ))}
    </>
  )
})

// ── Ana uygulama placeholder ──

// ── Ana uygulama ──────────────────────────────────────────────────────────────
export default function App({ cwd }: { cwd: string }) {
  const { exit } = useApp()
  const { stdout } = useStdout()
  const cols = stdout?.columns ?? 80

  const [model, setModel] = useState(DEFAULT_MODEL)
  const [models, setModels] = useState<Array<{ id: string; provider: string }>>([{ id: DEFAULT_MODEL, provider: "nvidia" }])
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)
  const [currentActivity, setCurrentActivity] = useState<string>("")
  const abortRef = useRef<AbortController | null>(null)
  const [screen, setScreen] = useState<"home" | "chat" | "model" | "confirm" | "resume">("home")
  const [usage, setUsage] = useState<UsageInfo | null>(null)
  const [agentMode, setAgentMode] = useState(false)
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  // Onay bekleyen komut
  const [pendingConfirm, setPendingConfirm] = useState<{
    msg: string
    onYes: () => void
    onNo: () => void
  } | null>(null)

  // #2 Canlı plan/todo panosu · #3 düzenleme onayı · #4 subagent görünürlüğü
  const [livePlan, setLivePlan] = useState<string>("")
  const [liveTodos, setLiveTodos] = useState<Array<{ id?: string; content: string; status: string }>>([])
  const [liveSubagents, setLiveSubagents] = useState<Array<{ name: string; label?: string; prompt?: string }>>([])
  // Onay modu VARSAYILAN KAPALI (açıkken ajan her düzenlemede e/h bekler → donma hissi).
  const [approveMode, setApproveMode] = useState(process.env.MINIAI_APPROVE === "1")
  const [editPrompt, setEditPrompt] = useState<{ tool: string; path: string } | null>(null)
  const approveResolve = useRef<((v: boolean) => void) | null>(null)

  const approveEdit = useCallback((edit: { tool: string; path: string; args: any }) => {
    return new Promise<boolean>((resolve) => {
      approveResolve.current = resolve
      setEditPrompt({ tool: edit.tool, path: edit.path })
    })
  }, [])
  const answerEdit = useCallback((ok: boolean) => {
    setEditPrompt(null)
    const r = approveResolve.current
    approveResolve.current = null
    if (r) r(ok)
  }, [])

  useEffect(() => { getModels().then(m => { const seen = new Set(); const unique = m.filter((x: any) => { if (seen.has(x.id)) return false; seen.add(x.id); return true }); setModels(unique) }).catch(() => {}) }, [])

  // Misafir modu kontrolü — ilk açılışta login gösterme
  useEffect(() => {
    if (shouldShowLoginPrompt()) {
      addSys("Giriş yapmadınız. /login ile Google ile giriş yapın veya misafir olarak devam edin.")
      markLoginPromptShown()
    }
  }, [])

  function addSys(content: string) {
    setMessages(prev => [...prev, { role: "assistant", content: `[sistem] ${content}` }])
  }

  function formatToolCallSummary(name: string, args: any): string {
    const norm = name.toLowerCase().replace(/[-_]/g, "")
    if (norm === "runcommand" || norm === "bash") {
      const cmd = args.CommandLine || args.command || ""
      return `run_command(${cmd.length > 55 ? cmd.slice(0, 52) + "..." : cmd})`
    }
    if (norm === "viewfile" || norm === "view") {
      const file = args.AbsolutePath || args.file_path || ""
      const range = args.StartLine ? `:${args.StartLine}-${args.EndLine || ""}` : ""
      return `view_file(${file}${range})`
    }
    if (norm === "replacefilecontent" || norm === "edit") {
      const file = args.TargetFile || args.file_path || ""
      return `replace_file_content(${file})`
    }
    if (norm === "writetofile" || norm === "write") {
      const file = args.TargetFile || args.file_path || ""
      return `write_to_file(${file})`
    }
    if (norm === "grepsearch" || norm === "grep") {
      const q = args.Query || args.pattern || ""
      return `grep_search("${q}")`
    }
    if (norm === "findbyname" || norm === "glob") {
      const pat = args.Pattern || args.pattern || ""
      return `find_by_name("${pat}")`
    }
    if (norm === "listdir" || norm === "ls") {
      const dir = args.DirectoryPath || args.path || "."
      return `list_dir(${dir})`
    }
    if (norm === "fetch") {
      const url = args.url || ""
      return `fetch(${url.length > 40 ? url.slice(0, 37) + "..." : url})`
    }
    return `${name}(${JSON.stringify(args).slice(0, 45)})`
  }

  // ── Unified Autonomous ReAct Agent Loop ───────────────────────────────────────
  const runAgent = useCallback(async (taskOrText: string) => {
    setLoading(true)
    setScreen("chat")
    const controller = new AbortController()
    abortRef.current = controller
    setLivePlan(""); setLiveTodos([]); setLiveSubagents([])

    let sessionId = currentSessionId
    if (!sessionId) {
      const session = createSession(model, taskOrText.slice(0, 60))
      sessionId = session.id
      setCurrentSessionId(sessionId)
    }

    addMessage(sessionId, "user", taskOrText)
    const newMessages: Message[] = [...messages, { role: "user", content: taskOrText }]
    setMessages(newMessages)
    setCurrentActivity("Planlama ve analiz yapılıyor...")

    try {
      const { text: responseText, usage: newUsage } = await runAgentLoop(
        model,
        newMessages,
        cwd,
        30,
        (event) => {
          switch (event.type) {
            case "step":
              break

            case "thinking": {
              if (event.data.text && event.data.text.trim()) {
                const rawThought = event.data.text.trim()
                const firstLine = rawThought.split("\n")[0]
                setCurrentActivity(firstLine.length > 55 ? firstLine.slice(0, 52) + "..." : firstLine)

                const timeStr = event.data.durationMs ? `${(event.data.durationMs / 1000).toFixed(1)}s` : ""
                const tokenStr = event.data.tokens ? `${event.data.tokens} tokens` : ""
                const meta = [timeStr, tokenStr].filter(Boolean).join(", ")
                const header = meta ? `Thought for ${meta}` : "Thought"
                setMessages(prev => [...prev, {
                  role: "assistant",
                  content: `thought:${header}\n${rawThought}`
                }])
              }
              break
            }

            case "tool_call": {
              const summary = formatToolCallSummary(event.data.name, event.data.args || {})
              setCurrentActivity(summary)
              setMessages(prev => [...prev, { role: "assistant", content: "tool_call:" + summary }])
              break
            }

            case "tool_result": {
              const timeStr = event.data.durationMs ? ` (${(event.data.durationMs / 1000).toFixed(1)}s)` : ""
              setCurrentActivity(`Tamamlandı: ${event.data.name}${timeStr}`)
              // ⚡ Anında geri bildirim: sadece anlamlı araçlarda ilk satır (manage_todos hariç)
              const noisy = /manage_todos|save_memory/.test(String(event.data.name || ""))
              const firstLine = String(event.data.output || "").trim().split("\n")[0] || ""
              if (!noisy && firstLine) setMessages(prev => [...prev, { role: "assistant", content: `[sistem] ↳ ${firstLine.slice(0, 140)}` }])
              break
            }

            case "response": {
              const full = String(event.data.text || "")
              if (!full) break
              // ANINDA göster (typewriter kaldırıldı — yavaş hissi veriyordu)
              setMessages(prev => [...prev, { role: "assistant", content: full }])
              break
            }

            case "plan":
              if (event.data.text) { setLivePlan(event.data.text); addSys(`📋 Plan:\n${event.data.text}`) }
              break

            case "context":
              setCurrentActivity(`📁 ${event.data.root} · ${(event.data.lang || []).join(", ")} · doğrulama: ${event.data.verifyCmd || "yok"}`)
              break

            case "checkpoint":
              addSys(`⛳ Checkpoint (geri dönülebilir): ${event.data.ref}`)
              break

            case "round":
              if ((event.data.round || 1) > 1) addSys(`↻ Tur ${event.data.round}/${event.data.maxRounds} (düzeltme)`)
              break

            case "verify":
              addSys(event.data.ok
                ? `✓ Doğrulama geçti (${event.data.cmd || "atlandı"})${event.data.changed === false ? " — ama değişiklik yok!" : ""}`
                : `✗ Doğrulama başarısız (${event.data.cmd || ""}) — düzeltiliyor…`)
              break

            case "no_change":
              addSys(`⚠️ Hiçbir dosya değişmedi — ajan gerçekten uygulamaya zorlanıyor (tur ${event.data.round})`)
              break

            case "recover":
              addSys(`↻ Hata geri besleniyor (tur ${event.data.round})`)
              break

            case "todos": {
              const list = (event.data.todos || []) as any[]
              setLiveTodos(prev => {
                const m = new Map(prev.map(t => [t.id || t.content, t]))
                for (const t of list) m.set(t.id || t.content, t)
                return [...m.values()]
              })
              break
            }

            case "subagent":
              setLiveSubagents(prev => [...prev, { name: event.data.name, label: event.data.label, prompt: event.data.prompt }])
              break

            case "summary": {
              const f = (event.data.files || []) as string[]
              const add = event.data.added ?? 0, rem = event.data.removed ?? 0
              const stat = event.data.diff ? `\n${event.data.diff}` : ""
              addSys(`📦 Özet: ${f.length ? f.length + " dosya değişti" : "değişiklik yok"}${add || rem ? ` (+${add} −${rem})` : ""}${event.data.verified ? " · doğrulandı ✓" : ""}\n${f.slice(0, 10).join("\n")}${stat}`)
              break
            }

            case "aborted":
              addSys("⏹ Kullanıcı tarafından durduruldu.")
              break

            case "error":
              addSys(event.data.message)
              break

            case "task_complete":
              setCurrentActivity("")
              break
          }
        },
        controller.signal,
        approveMode ? approveEdit : undefined,
      )

      if (responseText && sessionId) {
        addMessage(sessionId, "assistant", responseText)
      }
      if (newUsage) {
        setUsage(newUsage)
      }
    } catch (e: any) {
      addSys(`Hata: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setCurrentActivity("")
      setLoading(false)
    }
  }, [model, cwd, messages, currentSessionId])

  // ── Komut işleyici ───────────────────────────────────────────────────────────
  const handleCommand = useCallback(async (cmd: string) => {
    const [slash, ...rest] = cmd.trim().split(" ")
    const arg = rest.join(" ").trim()

    switch (slash) {
      case "/agent":
      case "/goal": {
        if (!arg) {
          addSys("Kullanım: /agent <görev açıklaması> (Örn: /agent src klasöründeki testleri çalıştır ve hataları düzelt)")
          setScreen("chat")
          break
        }
        await runAgent(arg)
        break
      }

      case "/help":
        setMessages(prev => [...prev, { role: "assistant", content: HELP_TEXT }])
        setScreen("chat")
        break

      case "/model":
        setScreen("model")
        break

      case "/models": {
        const list = models.map(m => `  [${m.provider}] ${m.id}`).join("\n")
        setMessages(prev => [...prev, { role: "assistant", content: `Modeller:\n${list}` }])
        setScreen("chat")
        break
      }

      case "/map": {
        setScreen("chat")
        const tree = mapProject(cwd)
        setMessages(prev => [...prev, { role: "assistant", content: `Proje haritası:\n\n${tree || "(boş)"}` }])
        break
      }

      case "/analyze": {
        setScreen("chat")
        addSys("Analiz ediliyor...")
        setLoading(true)
        try {
          const ctx = collectContext(cwd)
          const tree = mapProject(cwd)
          const result = await chat(model, [{
            role: "user",
            content: `Projeyi analiz et. Dosya yapısı, teknoloji yığını, güçlü/zayıf yönler, öneriler:\n\nDosya ağacı:\n${tree}\n\nİçerikler:\n${ctx}`
          }])
          setUsage(result.usage)
          setMessages(prev => [...prev, { role: "assistant", content: result.text }])
        } catch (e) { addSys(`Hata: ${e instanceof Error ? e.message : String(e)}`) }
        finally { setLoading(false) }
        break
      }

      case "/diff": {
        setScreen("chat")
        const diff = gitDiff(cwd)
        setMessages(prev => [...prev, { role: "assistant", content: diff || "(değişiklik yok)" }])
        break
      }

      case "/status": {
        setScreen("chat")
        const st = gitStatus(cwd)
        setMessages(prev => [...prev, { role: "assistant", content: st || "(temiz)" }])
        break
      }

      case "/undo": {
        setScreen("chat")
        try {
          const { readdirSync, copyFileSync, existsSync } = await import("fs")
          const { join } = await import("path")
          const backupDir = join(cwd, ".miniai-backups")
          if (!existsSync(backupDir)) { addSys("Yedek bulunamadı"); break }
          const files = readdirSync(backupDir).sort().reverse()
          if (!files.length) { addSys("Yedek bulunamadı"); break }
          const latest = files[0]
          const origRel = latest.replace(/\.\d+\.bak$/, "").replace(/_/g, "/")
          copyFileSync(join(backupDir, latest), join(cwd, origRel))
          addSys(`Geri alındı: ${origRel}`)
        } catch (e) { addSys(`Undo hatası: ${e instanceof Error ? e.message : String(e)}`) }
        break
      }

      case "/compact": {
        setScreen("chat")
        if (messages.length < 4) { addSys("Özetlenecek yeterli mesaj yok"); break }
        setLoading(true)
        try {
          const history = messages.map(m => `${m.role}: ${m.content}`).join("\n")
          const result = await chat(model, [{ role: "user", content: `Şu sohbeti kısaca özetle:\n${history}` }])
          setUsage(result.usage)
          setMessages([{ role: "assistant", content: `[Özet] ${result.text}` }])
        } catch (e) { addSys(`Hata: ${e instanceof Error ? e.message : String(e)}`) }
        finally { setLoading(false) }
        break
      }

      case "/resume": {
        const sessions = getAllSessions()
        setScreen("resume")
        break
      }

      case "/login": {
        setScreen("chat")
        const loginUrl = getLoginUrl()
        addSys(`Google ile giriş için tarayıcıda açın:\n${loginUrl}`)
        break
      }

      case "/logout": {
        clearTokens()
        addSys("Çıkış yapıldı.")
        setScreen("chat")
        break
      }

      case "/new":
      case "/clear":
      case "clear":
        clearScreen()
        setCurrentSessionId(null)
        setMessages([])
        setAgentMode(false)
        setScreen("home")
        break

      case "/settings": {
        const authState = getAuthState()
        const userStr = authState.loggedIn ? formatUser() : "Giriş yapılmamış"
        const historyCount = getAllSessions().length
        setMessages(prev => [...prev, { role: "assistant", content: `Ayarlar:\n  model: ${model}\n  api: https://miniai-eta.vercel.app\n  cwd: ${cwd}\n  version: ${VERSION}\n  kullanıcı: ${userStr}\n  geçmiş: ${historyCount} sohbet` }])
        setScreen("chat")
        break
      }

      case "/version":
        addSys(`Mini AI v${VERSION}`)
        setScreen("chat")
        break

      case "/exit":
        exit()
        break

      default:
        addSys(`Bilinmeyen komut: ${slash}  —  /help ile komutları gör`)
        setScreen("chat")
    }
  }, [models, model, cwd, messages, exit, runAgent])

  // ── Input handler ────────────────────────────────────────────────────────────
  const sendMessage = useCallback(async (textRaw: string) => {
    const text = (textRaw || "").trim()
    if (!text || loading) return

    // clear komutu icin ekranı temizle
    if (text === "clear" || text === "cls") {
      clearScreen()
      setCurrentSessionId(null)
      setMessages([])
      setAgentMode(false)
      setScreen("home")
      return
    }

    if (text.startsWith("/")) {
      await handleCommand(text)
      return
    }

    // Her kullanıcı mesajı doğrudan otonom ReAct motoruna gider!
    await runAgent(text)
  }, [loading, handleCommand, runAgent])

  // PromptPanel'den gelen metni ajan/komut hattına iletir (memo için sabit)
  const submitText = useCallback((t: string) => { void sendMessage(t) }, [sendMessage])

  // ── Geçmiş sohbet yükleme ─────────────────────────────────────────────────
  const handleResumeSelect = useCallback((session: Session) => {
    const loadedMessages: Message[] = session.messages.map(m => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }))
    setMessages(loadedMessages)
    setCurrentSessionId(session.id)
    setAgentMode(false)
    setScreen("chat")
  }, [])

  useInput((ch, key) => {
    // #3 Düzenleme onayı aktifse SADECE e/h (veya y/n) tuşları işlenir
    if (editPrompt) {
      const c = String(ch || "").toLowerCase()
      if (c === "e" || c === "y") answerEdit(true)
      else if (c === "h" || c === "n") answerEdit(false)
      return
    }
    if (screen === "model" || screen === "confirm" || screen === "resume") return
    if (key.escape || (key.ctrl && ch === "c")) {
      // Ajan çalışıyorsa: önce DURDUR (çıkma)
      if (loading) {
        abortRef.current?.abort()
        addSys("⏹ Durduruluyor…")
        return
      }
      if (screen === "chat") {
        setScreen("home"); setMessages([]); setAgentMode(false)
      }
      else exit()
      return
    }
    // Metin girişi + Enter artık PromptPanel'de (burada sadece global tuşlar).
  })

  const promptWidth = Math.min(75, Math.max(50, Math.floor(cols * 0.7)))

  // ── Onay ekranı ───────────────────────────────────────────────────────────
  if (screen === "confirm" && pendingConfirm) {
    return (
      <Box flexDirection="column">
        <ConfirmDialog message={pendingConfirm.msg} onYes={pendingConfirm.onYes} onNo={pendingConfirm.onNo} />
      </Box>
    )
  }

  // ── Model menüsü ──────────────────────────────────────────────────────────
  if (screen === "model") {
    return (
      <Box flexDirection="column">
        <ModelMenu
          models={models} current={model}
          onSelect={m => { setModel(m); setScreen(messages.length > 0 ? "chat" : "home") }}
          onCancel={() => setScreen(messages.length > 0 ? "chat" : "home")}
        />
      </Box>
    )
  }

  // ── Geçmiş sohbet menüsü ──────────────────────────────────────────────────
  if (screen === "resume") {
    return (
      <Box flexDirection="column">
        <ResumeMenu
          sessions={getAllSessions()}
          onSelect={handleResumeSelect}
          onCancel={() => setScreen("home")}
        />
      </Box>
    )
  }

  // ── Sohbet ekranı ─────────────────────────────────────────────────────────
  if (screen === "chat") {
    return (
      <Box flexDirection="column" paddingLeft={2} paddingRight={2}>
        {editPrompt && (
          <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingLeft={1} paddingRight={1} marginTop={1} marginBottom={1}>
            <Text color="yellow">⚠ Değişiklik onayı gerekiyor</Text>
            <Text color="white">{editPrompt.tool} → {editPrompt.path || "(komut)"}</Text>
            <Text><Text color="green">[e]</Text><Text color="gray">vet  </Text><Text color="red">[h]</Text><Text color="gray">ayır</Text></Text>
          </Box>
        )}
        {loading && (livePlan || liveTodos.length > 0 || liveSubagents.length > 0) && (
          <Box flexDirection="column" borderStyle="round" borderColor="gray" paddingLeft={1} paddingRight={1} marginTop={1}>
            {livePlan ? <Text color="cyan">📋 {livePlan.split("\n").filter(Boolean)[0] || "plan"}</Text> : null}
            {liveTodos.slice(0, 8).map((t, i) => (
              <Text key={i} color={t.status === "completed" ? "green" : t.status === "in_progress" ? "yellow" : "gray"}>
                {t.status === "completed" ? "✓" : t.status === "in_progress" ? "◐" : "○"} {String(t.content).slice(0, 70)}
              </Text>
            ))}
            {liveSubagents.length > 0 ? <Text color="magenta">🤖 alt-görev: {liveSubagents.length}</Text> : null}
          </Box>
        )}
        <Box flexDirection="column" paddingTop={1} paddingBottom={1} flexGrow={1}>
          <MessageList messages={messages} />
          {loading && (
            <Box marginTop={1} marginBottom={1} flexDirection="row" gap={1}>
              <Text color="magenta" bold>● AGENT</Text>
              <Spinner text={currentActivity || "Düşünüyor..."} />
              <Text color="gray">(Esc: durdur)</Text>
            </Box>
          )}
        </Box>
        <PromptPanel model={model} width={promptWidth} loading={loading} onSubmit={submitText} active={!loading && !editPrompt} />
        <Footer cwd={cwd} cols={cols} usage={usage} />
      </Box>
    )
  }

  // ── Ana ekran ─────────────────────────────────────────────────────────────
  return (
    <Box flexDirection="column" alignItems="center" paddingTop={1}>
      <Box flexGrow={1} />
      <Box flexDirection="column" alignItems="center" marginBottom={1}>
        {LOGO_LINES.map((line, i) => <Text key={i} color="white" bold>{line}</Text>)}
      </Box>
      <Box height={1} />
      <Box width={promptWidth}>
        <PromptPanel model={model} width={promptWidth} loading={loading} onSubmit={submitText} active={!loading && !editPrompt} />
      </Box>
      <Box width={promptWidth} marginTop={1} justifyContent="center">
        <Text color="gray">/help komutlar · /model model seç</Text>
      </Box>
      <Box flexGrow={1} />
      <Footer cwd={cwd} cols={cols} usage={usage} />
    </Box>
  )
}
