/**
 * useUserProfile.ts
 * React bindings for the "Ajan Öğrenme Modu" behavioral profile.
 *
 * - useUserProfile(userId?)  → profile state + mutation helpers (localStorage).
 * - useAnonymousUserId()     → a stable per-browser id at localStorage["miniai.user-id"].
 *
 * Additive module; safe when localStorage is unavailable.
 */

import { useCallback, useEffect, useState } from "react";
import {
  USER_ID_KEY,
  loadProfile,
  normalizeNoteForStorage,
  saveProfile,
  type UserProfile,
} from "@/services/userProfile";

function hasStorage(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

function createUserId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through */
  }
  return `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Stable anonymous user id, created on first use and persisted in localStorage
 * under `miniai.user-id`.
 */
export function useAnonymousUserId(): string {
  const [userId] = useState<string>(() => {
    if (!hasStorage()) return "anon";
    try {
      const existing = window.localStorage.getItem(USER_ID_KEY);
      if (existing) return existing;
      const id = createUserId();
      window.localStorage.setItem(USER_ID_KEY, id);
      return id;
    } catch {
      return "anon";
    }
  });
  return userId;
}

export interface UseUserProfileResult {
  profile: UserProfile;
  addNote: (note: string) => void;
  removeNote: (index: number) => void;
  clear: () => void;
  refresh: () => void;
}

/**
 * Manage the learned profile for `userId` (defaults to the anonymous id).
 */
export function useUserProfile(userId?: string): UseUserProfileResult {
  const anonId = useAnonymousUserId();
  const effectiveUserId = userId || anonId;

  const [profile, setProfile] = useState<UserProfile>(() => loadProfile(effectiveUserId));

  const refresh = useCallback(() => {
    setProfile(loadProfile(effectiveUserId));
  }, [effectiveUserId]);

  useEffect(() => {
    setProfile(loadProfile(effectiveUserId));
  }, [effectiveUserId]);

  const persist = useCallback(
    (next: UserProfile) => {
      const saved = saveProfile(next);
      setProfile(saved);
      return saved;
    },
    [],
  );

  const addNote = useCallback(
    (note: string) => {
      const trimmed = normalizeNoteForStorage(note);
      if (!trimmed) return;
      setProfile((current) => {
        const key = trimmed.toLocaleLowerCase("tr");
        const exists = current.notes.some((n) => n.toLocaleLowerCase("tr") === key);
        if (exists) return current;
        return persist({
          ...current,
          notes: [...current.notes, trimmed],
          updatedAt: new Date().toISOString(),
        });
      });
    },
    [persist],
  );

  const removeNote = useCallback(
    (index: number) => {
      setProfile((current) => {
        if (index < 0 || index >= current.notes.length) return current;
        const notes = current.notes.filter((_, i) => i !== index);
        return persist({ ...current, notes, updatedAt: new Date().toISOString() });
      });
    },
    [persist],
  );

  const clear = useCallback(() => {
    setProfile((current) => {
      const fresh = loadProfile(effectiveUserId);
      return persist({
        ...fresh,
        notes: [],
        updatedAt: new Date().toISOString(),
      });
    });
  }, [effectiveUserId, persist]);

  return { profile, addNote, removeNote, clear, refresh };
}

export default useUserProfile;
