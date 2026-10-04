// Mini AI — Google OAuth token yönetimi
// Token'lar ~/.config/miniai/auth.json dosyasında güvenli şekilde saklanır
// Kaynak koda, npm paketine veya git deposuna secret yazılmaz

import fs from "fs"
import path from "path"
import os from "os"

const CONFIG_DIR = path.join(os.homedir(), ".config", "miniai")
const AUTH_FILE = path.join(CONFIG_DIR, "auth.json")

export type AuthTokens = {
  access_token: string
  refresh_token?: string
  token_type: string
  expires_at: number
  email?: string
  name?: string
  picture?: string
}

export type AuthState = {
  loggedIn: boolean
  tokens: AuthTokens | null
}

// ── Güvenli dosya işlemleri ──────────────────────────────────────────────────

function ensureDir() {
  fs.mkdirSync(CONFIG_DIR, { recursive: true })
  try {
    fs.chmodSync(CONFIG_DIR, 0o700)
  } catch {}
}

function readAuth(): AuthTokens | null {
  try {
    ensureDir()
    if (!fs.existsSync(AUTH_FILE)) return null
    const raw = fs.readFileSync(AUTH_FILE, "utf8")
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function writeAuth(tokens: AuthTokens | null) {
  ensureDir()
  if (tokens === null) {
    if (fs.existsSync(AUTH_FILE)) fs.unlinkSync(AUTH_FILE)
    return
  }
  fs.writeFileSync(AUTH_FILE, JSON.stringify(tokens, null, 2), "utf8")
  try {
    fs.chmodSync(AUTH_FILE, 0o600)
  } catch {}
}

// ── Public fonksiyonlar ──────────────────────────────────────────────────────

export function getAuthState(): AuthState {
  const tokens = readAuth()
  if (!tokens) return { loggedIn: false, tokens: null }
  // Token süresi dolmuş mu?
  if (tokens.expires_at && Date.now() > tokens.expires_at) {
    // Refresh token varsa dene
    if (tokens.refresh_token) {
      return { loggedIn: true, tokens } // Uygulama refresh denemeli
    }
    return { loggedIn: false, tokens: null }
  }
  return { loggedIn: true, tokens }
}

export function saveTokens(tokens: AuthTokens): void {
  writeAuth(tokens)
}

export function clearTokens(): void {
  writeAuth(null)
}

export function isLoggedIn(): boolean {
  return getAuthState().loggedIn
}

export function getUserEmail(): string | null {
  const tokens = readAuth()
  return tokens?.email || null
}

export function getUserName(): string | null {
  const tokens = readAuth()
  return tokens?.name || null
}

// ── Token yenileme (backend proxy üzerinden) ─────────────────────────────────

export async function refreshAccessToken(
  refreshToken: string
): Promise<AuthTokens | null> {
  try {
    const API_BASE =
      process.env.MINIAI_API_URL || "https://miniai-eta.vercel.app"
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as {
      access_token: string
      refresh_token?: string
      expires_in: number
    }
    const current = readAuth()
    const newTokens: AuthTokens = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || refreshToken,
      token_type: "Bearer",
      expires_at: Date.now() + data.expires_in * 1000,
      email: current?.email,
      name: current?.name,
      picture: current?.picture,
    }
    writeAuth(newTokens)
    return newTokens
  } catch {
    return null
  }
}

// ── Google OAuth URL oluşturma ───────────────────────────────────────────────

export function getLoginUrl(): string {
  const API_BASE =
    process.env.MINIAI_API_URL || "https://miniai-eta.vercel.app"
  return `${API_BASE}/api/auth/google`
}

export function getAuthCallbackPort(): number {
  return 3847 // Mini AI auth callback port
}

// ── Kullanıcı bilgisi formatla ────────────────────────────────────────────────

export function formatUser(): string {
  const state = getAuthState()
  if (!state.loggedIn || !state.tokens) return "Giriş yapılmamış"
  const name = state.tokens.name || state.tokens.email || "Kullanıcı"
  const email = state.tokens.email ? ` (${state.tokens.email})` : ""
  return `${name}${email}`
}
