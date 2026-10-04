// ─────────────────────────────────────────────────────────────────────────────
// Mini AI — thread/mesajlaşma + subagent motoru (Sweet uyumlu)
// ─────────────────────────────────────────────────────────────────────────────
import fs from "fs"
import os from "os"
import path from "path"
import { chatWithTools, type Message } from "./api.js"
import { SWEET_TOOL_DEFS } from "./sweet-tool-defs.js"

const MINIAI_HOME = process.env.MINIAI_HOME || path.join(os.homedir(), ".miniai")
const STATE_DIR = path.join(MINIAI_HOME, "state")
const MODEL = process.env.MINIAI_MODEL || "openai/gpt-oss-20b"

function ensureDirs() { try { fs.mkdirSync(STATE_DIR, { recursive: true }) } catch {} }
function readJson<T = any>(f: string, def: T): T { try { return JSON.parse(fs.readFileSync(f, "utf8")) as T } catch { return def } }
function writeJson(f: string, o: any) { ensureDirs(); fs.writeFileSync(f, JSON.stringify(o, null, 2)) }

// ── Ortak thread/mesaj deposu ─────────────────────────────────────────────────
const STORE = () => path.join(STATE_DIR, "mailbox.json")
type Msg = { id: number; role: string; content: string; ts: number; consumed?: boolean; from?: string }
type Thread = { id: number; title: string; status: string; kind: "user" | "agent"; messages: Msg[] }
type Store = { nextThreadId: number; nextMsgId: number; threads: Thread[] }
function load(): Store { return readJson<Store>(STORE(), { nextThreadId: 1, nextMsgId: 1, threads: [] }) }
function save(s: Store) { writeJson(STORE(), s) }

function newThread(title: string, kind: "user" | "agent", content?: string): Thread {
  const s = load()
  const t: Thread = { id: s.nextThreadId++, title, status: "open", kind, messages: [] }
  if (content) t.messages.push({ id: s.nextMsgId++, role: kind === "agent" ? "agent" : "user", content, ts: Date.now() })
  s.threads.unshift(t); save(s); return t
}
function addReply(threadId: number, content: string, role = "agent", from?: string): Msg {
  const s = load(); const t = s.threads.find(x => x.id === threadId)
  if (!t) throw new Error(`Thread bulunamadı: ${threadId}`)
  const m: Msg = { id: s.nextMsgId++, role, content, ts: Date.now(), from }
  t.messages.push(m); save(s); return m
}

export const threadTools = {
  create_thread: (a: any) => { const t = newThread(a.title, "user", a.content); return `Thread oluşturuldu: #${t.id} — ${t.title}` },
  list_threads: () => { const s = load(); const t = s.threads.filter(x => x.kind === "user")
    return t.length ? t.map(x => `#${x.id} [${x.status}] ${x.title} (${x.messages.length} mesaj)`).join("\n") : "(thread yok)" },
  read_thread: (a: any) => { const s = load(); const t = s.threads.find(x => x.id === a.thread_id)
    if (!t) throw new Error("Thread yok"); return t.messages.filter(m => m.id > (a.after_id || 0)).map(m => `[${m.id}] ${m.role}: ${m.content}`).join("\n") || "(yeni mesaj yok)" },
  reply_to_thread: (a: any) => { addReply(a.thread_id, a.content, "agent"); return `Yanıt gönderildi → #${a.thread_id}` },
  check_messages: () => { const s = load(); const out: string[] = []
    for (const t of s.threads) for (const m of t.messages) if (!m.consumed && m.role === "user") { out.push(`#${t.id} ${t.title}: ${m.content}`); m.consumed = true }
    save(s); return out.length ? out.join("\n") : "(yeni mesaj yok)" },

  create_agent_thread: (a: any) => { const t = newThread(a.title, "agent", a.content); return `Ajan thread: #${t.id} — ${t.title}` },
  list_agent_threads: () => { const s = load(); const t = s.threads.filter(x => x.kind === "agent")
    return t.length ? t.map(x => `#${x.id} ${x.title} (${x.messages.length})`).join("\n") : "(ajan thread yok)" },
  read_agent_thread: (a: any) => { const s = load(); const t = s.threads.find(x => x.id === a.thread_id)
    if (!t) throw new Error("Thread yok"); return t.messages.filter(m => m.id > (a.after_id || 0)).map(m => `[${m.id}] ${m.from || m.role}: ${m.content}`).join("\n") || "(yeni yok)" },
  post_to_thread: (a: any) => { addReply(a.thread_id, a.content, "agent"); return `Gönderildi → #${a.thread_id}` },
  send_agent_message: (a: any) => { const s = load()
    let t = s.threads.find(x => x.kind === "agent" && x.title === `dm:${a.to}`)
    if (!t) { t = { id: s.nextThreadId++, title: `dm:${a.to}`, status: "open", kind: "agent", messages: [] }; s.threads.unshift(t) }
    t.messages.push({ id: s.nextMsgId++, role: "agent", from: "self", content: a.content, ts: Date.now() }); save(s)
    return `Mesaj gönderildi → ${a.to}` },
  check_agent_messages: (a: any) => { const s = load(); const out: string[] = []
    for (const t of s.threads) for (const m of t.messages) if (!m.consumed && m.role !== "user" && (!a.from || m.from === a.from)) { out.push(`${m.from || t.title}: ${m.content}`); m.consumed = true }
    save(s); return out.length ? out.join("\n") : "(ajan mesajı yok)" },
  list_agents: () => "self, orchestrator, * (broadcast)",
}

// ── Subagent motoru ───────────────────────────────────────────────────────────
type Job = { id: string; label: string; prompt: string; status: "running" | "done" | "error"; report: string; events: string[]; startedAt: number }
const JOBS = new Map<string, Job>()

async function runLoop(prompt: string, systemPrompt: string, maxTurns: number, runTool: (n: string, a: any) => Promise<string>, job?: Job): Promise<string> {
  const history: Message[] = [
    { role: "user", content: systemPrompt },
    { role: "user", content: prompt },
  ]
  let final = ""
  for (let i = 0; i < maxTurns; i++) {
    let r: any
    try { r = await chatWithTools(MODEL, history, SWEET_TOOL_DEFS) } catch (e: any) { return `Subagent hata: ${e.message}` }
    job?.events.push(`adım ${i + 1}: ${(r.text || "").slice(0, 200)}`)
    if (!r.toolCalls || !r.toolCalls.length) { final = r.text || ""; break }
    history.push({ role: "assistant", content: r.text || "", tool_calls: r.toolCalls.map((tc: any) => ({ id: tc.id, type: "function", function: { name: tc.name, arguments: JSON.stringify(tc.arguments || {}) } })) } as any)
    for (const tc of r.toolCalls) {
      const out = await runTool(tc.name, tc.arguments || {})
      history.push({ role: "tool", tool_call_id: tc.id, content: out.slice(0, 15000) } as any)
    }
  }
  return final || "(subagent nihai rapor üretmedi)"
}

export function makeSubagentTools(runTool: (n: string, a: any) => Promise<string>) {
  return {
    run_subagent: async (a: any) => {
      const sys = "You are a focused subagent. Complete the task using tools, then give a concise final report."
      return await runLoop(a.prompt, sys, a.max_turns || 50, runTool)
    },
    run_subagent_async: (a: any) => {
      const id = "job_" + Date.now().toString(36)
      const job: Job = { id, label: a.label || "subagent", prompt: a.prompt || "", status: "running", report: "", events: [], startedAt: Date.now() }
      JOBS.set(id, job)
      runLoop(a.prompt || "", a.system_prompt || "You are a focused subagent.", a.max_turns || 50, runTool, job)
        .then(rep => { job.report = rep; job.status = "done" })
        .catch(e => { job.report = String(e); job.status = "error" })
      return `Arka plan görevi başlatıldı: ${id} (${job.label})`
    },
    poll_subagent: (a: any) => {
      const job = JOBS.get(a.job_id)
      if (!job) return `Görev bulunamadı: ${a.job_id}`
      const evs = (job.events || []).slice(a.since_event_index || 0)
      return JSON.stringify({ job_id: job.id, status: job.status, report: job.report, events: a.verbose ? evs : evs.slice(-3) }, null, 2)
    },
    list_subagents: () => { const all = [...JOBS.values()]
      return all.length ? all.map(j => `${j.id} [${j.status}] ${j.label}`).join("\n") : "(subagent yok)" },
    cancel_subagent_job: (a: any) => { const j = JOBS.get(a.job_id); if (!j) return "Görev yok"; j.status = "error"; j.report = "iptal edildi"; return `İptal: ${a.job_id}` },
  }
}
