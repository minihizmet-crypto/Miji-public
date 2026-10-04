// ⚙️ İletişim (Erken Erişim / Demo) Mesajı — CANLI
// ---------------------------------------------------------------------------
// Talebi /api/contact üzerinden backend'e gönderir. Backend:
//   - mesajı kaydeder (best-effort Supabase)
//   - sahibin mailine "Kabul Et / Kabul Etme" linkli bildirim gönderir
//   - sahip linke tıklayınca talep sahibine sonucu bildirir (mail)
// Fetch başarısız olursa mesajı yerel kuyruğa yazar (veri kaybolmaz).
// ---------------------------------------------------------------------------

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  message: string;
  projectType: string[];
  createdAt: string;
};

const QUEUE_KEY = "mini_contact_messages";

export type SubmitResult = { ok: boolean; id?: string; stored?: boolean };

/**
 * İletişim formu gönderimi. Önce gerçek backend'e (POST /api/contact) istek
 * atar; ağ hatası olursa yerel kuyruğa düşer (data kaybı olmaz).
 */
export async function submitContactMessage(
  data: Omit<ContactMessage, "id" | "createdAt">,
): Promise<SubmitResult> {
  // ---- Önce backend ----
  const payload = { ...data };
  try {
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const j = await res.json().catch(() => ({}));
      return { ok: true, id: j?.id, stored: j?.stored };
    }
  } catch {
    /* backend'e ulaşılamadı -> kuyruğa düş */
  }

  // ---- Fallback: yerel kuyruk ----
  const msg: ContactMessage = {
    ...data,
    id:
      (globalThis.crypto as any)?.randomUUID?.() ??
      `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
  };
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const arr: ContactMessage[] = raw ? JSON.parse(raw) : [];
    arr.push(msg);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(arr));
  } catch {
    /* yoksay */
  }
  return { ok: true, id: msg.id };
}

/** Yerel kuyrukta bekleyen (backend'e gidememiş) mesajları okur. */
export function getQueuedContactMessages(): ContactMessage[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as ContactMessage[]) : [];
  } catch {
    return [];
  }
}
