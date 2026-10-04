/**
 * userProfile.ts
 * "Ajan Öğrenme Modu" (Agent Learning Mode) — persistent, per-user behavioral
 * profile stored in localStorage. Learns from interactions across sessions and
 * produces a compact Turkish system-prompt snippet the agent can inject.
 *
 * This module is purely additive: it has no dependency on the rest of the app
 * and degrades gracefully when localStorage is unavailable (SSR / tests).
 */

export type ProfileLanguage = "tr" | "en" | "other";

export interface UserProfileStats {
  sessions: number;
  messages: number;
  shortAnswers: number;
  wantsCode: number;
  wantsImages: number;
}

export interface UserProfile {
  version: number;
  userId: string;
  language: ProfileLanguage;
  notes: string[];
  stats: UserProfileStats;
  /** 24-length histogram: index = hour of day (0-23), value = interaction count. */
  activeHours: number[];
  lastSeen: string;
  updatedAt: string;
}

export interface InteractionInput {
  userText: string;
  assistantText: string;
}

/** Bump when the on-disk shape changes. */
export const PROFILE_VERSION = 1;

/** Base localStorage key prefix; the v1 suffix keeps old data cleanly isolated. */
const PROFILE_KEY_PREFIX = "miniai.user-profile.v1";

/** localStorage key for the anonymous, stable user id. */
export const USER_ID_KEY = "miniai.user-id";

/** All persisted notes are matched case/space-insensitively to dedupe. */
function normalizeNoteKey(note: string): string {
  return note.trim().toLocaleLowerCase("tr");
}

/** Trim and collapse whitespace before a note is stored. */
export function normalizeNoteForStorage(note: string): string {
  return (note || "").trim().replace(/\s+/g, " ");
}

/**
 * Build the storage key for a user id. Empty/unknown ids collapse to "anon".
 */
export function profileKey(userId?: string): string {
  return `${PROFILE_KEY_PREFIX}.${userId || "anon"}`;
}

function hasStorage(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

function defaultProfile(userId?: string): UserProfile {
  const now = new Date().toISOString();
  return {
    version: PROFILE_VERSION,
    userId: userId || "anon",
    language: "other",
    notes: [],
    stats: {
      sessions: 0,
      messages: 0,
      shortAnswers: 0,
      wantsCode: 0,
      wantsImages: 0,
    },
    activeHours: new Array(24).fill(0),
    lastSeen: now,
    updatedAt: now,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Recursive merge used for patches and for merging stored data over defaults.
 * Plain objects merge recursively; everything else (arrays, primitives) is
 * replaced by the patch value when defined.
 */
function deepMerge<T>(base: T, patch: unknown): T {
  if (!isPlainObject(patch)) return base;
  const out: Record<string, unknown> = isPlainObject(base) ? { ...(base as Record<string, unknown>) } : {};
  for (const key of Object.keys(patch)) {
    const patchValue = (patch as Record<string, unknown>)[key];
    const baseValue = out[key];
    if (patchValue === undefined) continue;
    if (isPlainObject(patchValue) && isPlainObject(baseValue)) {
      out[key] = deepMerge(baseValue, patchValue);
    } else {
      out[key] = patchValue;
    }
  }
  return out as T;
}

/**
 * Coerce an arbitrary parsed value into a valid UserProfile, filling missing
 * fields from defaults and repairing the activeHours histogram length.
 */
function normalizeProfile(raw: unknown, userId?: string): UserProfile {
  const source = isPlainObject(raw) ? raw : {};
  const base = defaultProfile(userId);
  const merged = deepMerge<UserProfile>(base, source);

  merged.userId = typeof source.userId === "string" && source.userId ? source.userId : userId || "anon";
  merged.version = PROFILE_VERSION;

  if (merged.language !== "tr" && merged.language !== "en" && merged.language !== "other") {
    merged.language = "other";
  }

  const notes = Array.isArray(merged.notes) ? merged.notes : [];
  merged.notes = notes.filter((n): n is string => typeof n === "string" && n.trim().length > 0);

  const rawStats = isPlainObject(source.stats) ? source.stats : {};
  merged.stats = {
    sessions: toCount(rawStats.sessions),
    messages: toCount(rawStats.messages),
    shortAnswers: toCount(rawStats.shortAnswers),
    wantsCode: toCount(rawStats.wantsCode),
    wantsImages: toCount(rawStats.wantsImages),
  };

  const rawHours = Array.isArray((source as { activeHours?: unknown }).activeHours)
    ? ((source as { activeHours?: unknown[] }).activeHours as unknown[])
    : [];
  const histogram = new Array(24).fill(0);
  for (let i = 0; i < 24; i++) histogram[i] = toCount(rawHours[i]);
  merged.activeHours = histogram;

  merged.lastSeen = typeof merged.lastSeen === "string" ? merged.lastSeen : base.lastSeen;
  merged.updatedAt = typeof merged.updatedAt === "string" ? merged.updatedAt : base.updatedAt;

  return merged;
}

function toCount(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

/**
 * Load the stored profile, merged over defaults. Never throws.
 */
export function loadProfile(userId?: string): UserProfile {
  if (!hasStorage()) return defaultProfile(userId);
  try {
    const rawText = window.localStorage.getItem(profileKey(userId));
    if (!rawText) return defaultProfile(userId);
    return normalizeProfile(JSON.parse(rawText), userId);
  } catch {
    return defaultProfile(userId);
  }
}

/**
 * Persist a profile. Returns the saved profile. Never throws.
 */
export function saveProfile(profile: UserProfile): UserProfile {
  const normalized = normalizeProfile(profile, profile?.userId);
  if (!hasStorage()) return normalized;
  try {
    window.localStorage.setItem(profileKey(normalized.userId), JSON.stringify(normalized));
  } catch {
    /* quota / private mode — ignore */
  }
  return normalized;
}

/**
 * Deep-merge a patch into the stored profile, persist, and return the result.
 */
export function updateProfile(userId: string | undefined, patch: Partial<UserProfile>): UserProfile {
  const current = loadProfile(userId);
  const merged = normalizeProfile(deepMerge<UserProfile>(current, patch), userId);
  merged.updatedAt = new Date().toISOString();
  return saveProfile(merged);
}

/* ------------------------------------------------------------------ *
 * Heuristics
 * ------------------------------------------------------------------ */

const TURKISH_SPECIFIC_CHARS = /[çğıöşüÇĞİÖŞÜ]/;
const TURKISH_WORDS =
  /\b(bir|ve|bu|ne|nasıl|neden|niçin|için|evet|hayır|merhaba|teşekkür|teşekkürler|lütfen|ama|çok|daha|ben|sen|bana|bunu|şu|var|yok|değil|nasılsın|göster|anlat)\b/i;
const CODE_REQUEST =
  /(\bkod\b|\bcode\b|fonksiyon|function|örnek|example|script|implement|komut|program|hatası|bug|error|api|regex|sql|python|javascript|typescript|\byaz\b|\bwrite\b)/i;
const IMAGE_REQUEST =
  /(görsel|resim|fotoğraf|foto|çiz|çizer|image|picture|photo|draw|render|logo|icon|ikon|png|jpg|svg)/i;
const LATIN_WORD = /[a-zA-Z]/;

/** Detect the dominant language of a user message. */
export function detectLanguage(text: string): ProfileLanguage {
  const value = (text || "").trim();
  if (!value) return "other";
  if (TURKISH_SPECIFIC_CHARS.test(value) || TURKISH_WORDS.test(value)) return "tr";
  if (LATIN_WORD.test(value)) return "en";
  return "other";
}

/** Number of whitespace-separated tokens; used to judge answer length. */
export function wordCount(text: string): number {
  const value = (text || "").trim();
  return value ? value.split(/\s+/).length : 0;
}

/** True when the user is asking for code/technical examples. */
export function isCodeRequest(text: string): boolean {
  return CODE_REQUEST.test(text || "");
}

/** True when the user is asking for / prefers images. */
export function isImageRequest(text: string): boolean {
  return IMAGE_REQUEST.test(text || "");
}

/** True when the user message is very short — signals a preference for brevity. */
export function isShortAnswer(text: string): boolean {
  const count = wordCount(text);
  return count > 0 && count <= 4;
}

/**
 * Map an hour (0-23) to a Turkish day-part label and its note.
 */
export function hourBucketNote(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 0 && h < 6) return "Kullanıcı gece saatlerinde aktif";
  if (h < 12) return "Kullanıcı sabah saatlerinde aktif";
  if (h < 18) return "Kullanıcı öğlen saatlerinde aktif";
  return "Kullanıcı akşam saatlerinde aktif";
}

/**
 * Derive candidate Turkish notes from a single interaction. Only notes not
 * already present in `profile.notes` (or later in the same batch) are returned.
 */
export function deriveNotes(userText: string, assistantText: string, profile: UserProfile): string[] {
  const existing = new Set((profile?.notes || []).map(normalizeNoteKey));
  const found: string[] = [];

  const push = (note: string) => {
    const key = normalizeNoteKey(note);
    if (!key || existing.has(key)) return;
    existing.add(key);
    found.push(note);
  };

  if (isShortAnswer(userText)) push("Kullanıcı kısa cevap sever");
  if (isCodeRequest(userText)) push("Kullanıcı kod örneği ister");
  if (detectLanguage(userText) === "tr") push("Kullanıcı Türkçe konuşur");
  if (isImageRequest(userText)) push("Kullanıcı görsel tercih eder");

  push(hourBucketNote(new Date().getHours()));

  return found;
}

/* ------------------------------------------------------------------ *
 * Recording interactions
 * ------------------------------------------------------------------ */

/**
 * Sessions are counted once per page-load per user. A module-level guard keeps
 * recordInteraction idempotent for the session count without extra storage.
 */
const countedSessions = new Set<string>();

/**
 * Record one interaction: bump counters, update the hour histogram, merge any
 * newly-derived notes, and persist. Returns the updated profile.
 */
export function recordInteraction(userId: string | undefined, interaction: InteractionInput): UserProfile {
  const profile = loadProfile(userId);
  const userText = interaction?.userText ?? "";
  const assistantText = interaction?.assistantText ?? "";

  const now = new Date();
  const hour = now.getHours();
  const iso = now.toISOString();

  const sessionKey = profile.userId || "anon";
  if (!countedSessions.has(sessionKey)) {
    countedSessions.add(sessionKey);
    profile.stats.sessions += 1;
  }

  if (userText.trim() || assistantText.trim()) {
    profile.stats.messages += 1;
  }

  if (isShortAnswer(userText)) profile.stats.shortAnswers += 1;
  if (isCodeRequest(userText)) profile.stats.wantsCode += 1;
  if (isImageRequest(userText)) profile.stats.wantsImages += 1;

  const lang = detectLanguage(userText);
  if (lang !== "other" || profile.language === "other") profile.language = lang;

  if (hour >= 0 && hour < 24) {
    if (!Array.isArray(profile.activeHours) || profile.activeHours.length !== 24) {
      profile.activeHours = new Array(24).fill(0);
    }
    profile.activeHours[hour] += 1;
  }

  const newNotes = deriveNotes(userText, assistantText, profile);
  if (newNotes.length) profile.notes = [...profile.notes, ...newNotes];

  profile.lastSeen = iso;
  profile.updatedAt = iso;

  return saveProfile(profile);
}

/**
 * Build a compact Turkish system-prompt snippet from the learned notes.
 */
export function buildProfileSummary(profile: UserProfile): string {
  const notes = (profile?.notes || []).filter((n) => typeof n === "string" && n.trim().length > 0);
  if (!notes.length) return "Kullanıcı profili: henüz yeterli bilgi yok.";
  return `Kullanıcı profili: ${notes.join("; ")}.`;
}

/**
 * Convenience: the hour with the most recorded interactions, or null if none.
 */
export function busiestHour(profile: UserProfile): number | null {
  const hours = profile?.activeHours || [];
  let best = -1;
  let bestValue = 0;
  for (let i = 0; i < hours.length && i < 24; i++) {
    if ((hours[i] || 0) > bestValue) {
      bestValue = hours[i] || 0;
      best = i;
    }
  }
  return best >= 0 ? best : null;
}
