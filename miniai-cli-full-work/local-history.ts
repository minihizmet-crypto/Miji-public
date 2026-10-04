import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import type { Message } from "./api.js"

const DIR = path.join(os.homedir(), ".config", "miniai")
const FILE = path.join(DIR, "history.json")

export type LocalConversation = {
  id: string
  title: string
  model: string
  messages: Message[]
  createdAt: string
  updatedAt: string
}

function ensureDir() {
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 })
  try { fs.chmodSync(DIR, 0o700) } catch {}
}

export function loadLocalConversations(): LocalConversation[] {
  try {
    const data = JSON.parse(fs.readFileSync(FILE, "utf8")) as { conversations?: LocalConversation[] }
    return Array.isArray(data.conversations) ? data.conversations : []
  } catch { return [] }
}

export function saveLocalConversations(conversations: LocalConversation[]) {
  ensureDir()
  const temp = `${FILE}.${process.pid}.tmp`
  fs.writeFileSync(temp, `${JSON.stringify({ version: 1, conversations }, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(temp, FILE)
  try { fs.chmodSync(FILE, 0o600) } catch {}
}

export function makeLocalConversation(title: string, model: string, messages: Message[]): LocalConversation {
  const now = new Date().toISOString()
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title, model, messages, createdAt: now, updatedAt: now }
}

export function upsertLocalConversation(all: LocalConversation[], conversation: LocalConversation): LocalConversation[] {
  return [conversation, ...all.filter(item => item.id !== conversation.id)]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 50)
}

export { FILE as LOCAL_HISTORY_FILE }
