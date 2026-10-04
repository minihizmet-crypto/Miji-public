// Mini AI — Yerel sohbet geçmişi yönetimi
// Geçmiş ~/.config/miniai/history.json dosyasında saklanır
// Her sohbet bir "session" olarak kaydedilir

import fs from "fs"
import path from "path"
import os from "os"

export type ChatMessage = {
  role: "user" | "assistant"
  content: string
  timestamp: number
}

export type Session = {
  id: string
  title: string
  model: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

const CONFIG_DIR = path.join(os.homedir(), ".config", "miniai")
const HISTORY_FILE = path.join(CONFIG_DIR, "history.json")

// ── Güvenli okuma/yazma ─────────────────────────────────────────────────────

function ensureDir() {
  fs.mkdirSync(CONFIG_DIR, { recursive: true })
  try {
    fs.chmodSync(CONFIG_DIR, 0o700)
  } catch {}
}

function readHistory(): Session[] {
  try {
    ensureDir()
    if (!fs.existsSync(HISTORY_FILE)) return []
    const raw = fs.readFileSync(HISTORY_FILE, "utf8")
    const data = JSON.parse(raw)
    return Array.isArray(data.sessions) ? data.sessions : []
  } catch {
    return []
  }
}

function writeHistory(sessions: Session[]) {
  ensureDir()
  fs.writeFileSync(
    HISTORY_FILE,
    JSON.stringify({ sessions }, null, 2),
    "utf8"
  )
  try {
    fs.chmodSync(HISTORY_FILE, 0o600)
  } catch {}
}

// ── Public fonksiyonlar ──────────────────────────────────────────────────────

export function getAllSessions(): Session[] {
  return readHistory().sort((a, b) => b.updatedAt - a.updatedAt)
}

export function getSession(id: string): Session | undefined {
  return readHistory().find((s) => s.id === id)
}

export function createSession(model: string, title?: string): Session {
  const sessions = readHistory()
  const id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const session: Session = {
    id,
    title: title || "Yeni sohbet",
    model,
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
  sessions.push(session)
  writeHistory(sessions)
  return session
}

export function addMessage(
  sessionId: string,
  role: "user" | "assistant",
  content: string
): void {
  const sessions = readHistory()
  const session = sessions.find((s) => s.id === sessionId)
  if (!session) return

  session.messages.push({ role, content, timestamp: Date.now() })
  session.updatedAt = Date.now()

  // Otomatik başlık: İlk kullanıcı mesajından
  if (
    session.messages.length === 1 &&
    role === "user" &&
    session.title === "Yeni sohbet"
  ) {
    session.title = content.slice(0, 60) + (content.length > 60 ? "..." : "")
  }

  writeHistory(sessions)
}

export function updateSessionTitle(sessionId: string, title: string): void {
  const sessions = readHistory()
  const session = sessions.find((s) => s.id === sessionId)
  if (!session) return
  session.title = title
  session.updatedAt = Date.now()
  writeHistory(sessions)
}

export function deleteSession(id: string): void {
  const sessions = readHistory().filter((s) => s.id !== id)
  writeHistory(sessions)
}

export function clearAllHistory(): void {
  writeHistory([])
}

// ── Misafir modu ─────────────────────────────────────────────────────────────

export type GuestConfig = {
  isGuest: boolean
  lastLoginPromptShown: number
}

const GUEST_CONFIG_FILE = path.join(CONFIG_DIR, "config.json")

export function getGuestConfig(): GuestConfig {
  try {
    ensureDir()
    if (!fs.existsSync(GUEST_CONFIG_FILE)) {
      return { isGuest: false, lastLoginPromptShown: 0 }
    }
    return JSON.parse(fs.readFileSync(GUEST_CONFIG_FILE, "utf8"))
  } catch {
    return { isGuest: false, lastLoginPromptShown: 0 }
  }
}

export function setGuestMode(isGuest: boolean): void {
  ensureDir()
  const config = getGuestConfig()
  config.isGuest = isGuest
  fs.writeFileSync(GUEST_CONFIG_FILE, JSON.stringify(config, null, 2), "utf8")
  try {
    fs.chmodSync(GUEST_CONFIG_FILE, 0o600)
  } catch {}
}

export function shouldShowLoginPrompt(): boolean {
  const config = getGuestConfig()
  if (config.isGuest) return false
  // Son 24 saatte gösterildiyse tekrar gösterme
  const oneDay = 24 * 60 * 60 * 1000
  return Date.now() - config.lastLoginPromptShown > oneDay
}

export function markLoginPromptShown(): void {
  ensureDir()
  const config = getGuestConfig()
  config.lastLoginPromptShown = Date.now()
  fs.writeFileSync(GUEST_CONFIG_FILE, JSON.stringify(config, null, 2), "utf8")
}

// ── Son max session sayısı ───────────────────────────────────────────────────

const MAX_SESSIONS = 50

export function pruneOldSessions() {
  const sessions = readHistory()
  if (sessions.length <= MAX_SESSIONS) return
  const sorted = sessions.sort((a, b) => a.updatedAt - b.updatedAt)
  const toDelete = sorted.slice(0, sorted.length - MAX_SESSIONS)
  const remaining = sorted.slice(sorted.length - MAX_SESSIONS)
  writeHistory(remaining)
}
