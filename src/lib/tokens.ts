// Mini AI Token Sistemi: kullanıcı başına günlük 50M token kotası.
// Per-kullanıcı olduğu için sayaç client-side (localStorage) tutulur.
// Gerçek token kullanımı backend'den (/chatrequest yanıtındaki `usage`) gelir,
// frontend burada güne göre toplar ve kotayı aşınca erişimi engeller.
import { toast } from "sonner";

const DAILY_TOKEN_LIMIT = 50_000_000; // günde 50M token
const KEY = "mini_tokens_v1";
const PROMO_UNLIMITED_KEY = "mini_promo_unlimited"; // PRO/MAX sınırsız bayrağı kotayı atlar

export type TokenState = {
  used: number;
  limit: number;
  remaining: number;
  date: string; // sayacın ait olduğu gün (YYYY-MM-DD)
  exhausted: boolean;
};

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;
}

type Stored = { date: string; used: number };

function read(): Stored {
  const today = todayStr();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p.date === "string" && typeof p.used === "number") {
        // Gün değiştiyse sıfırla (yeni gün → yeni 50M hakkı)
        if (p.date !== today) return { date: today, used: 0 };
        return { date: p.date, used: Math.max(0, p.used) };
      }
    }
  } catch {}
  return { date: today, used: 0 };
}

function write(st: Stored): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(st));
  } catch {}
}

export function isTokenUnlimited(): boolean {
  try {
    return localStorage.getItem(PROMO_UNLIMITED_KEY) === "1";
  } catch {
    return false;
  }
}

export function getTokenState(): TokenState {
  const st = read();
  const remaining = Math.max(0, DAILY_TOKEN_LIMIT - st.used);
  return {
    used: st.used,
    limit: DAILY_TOKEN_LIMIT,
    remaining,
    date: st.date,
    exhausted: remaining <= 0,
  };
}

// Gerçek/failover token kullanımını ekler. Sadece aynı gün birikir.
export function recordTokenUsage(total: number): void {
  if (!total || total <= 0) return;
  const st = read();
  const used = st.used + Math.round(total);
  write({ date: st.date, used });
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

// Günlük kotanın sıfırlanacağı ana (00:00 UTC) kalan milisaniye
//  — eski kredi geri sayım sayaçının token versiyonu
export function getMsUntilTokenReset(): number {
  const now = new Date();
  const reset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0));
  return Math.max(0, reset.getTime() - now.getTime());
}

export function formatCountdown(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// Kullanıcıya kotanın dolduğunu söyleyen dostça mesaj
export function showQuotaExhaustedToast(): void {
  toast.error("Üzülme! Bugünkü 50M token hakkın doldu. Yarın tekrar deneyebilirsin.", {
    duration: 6000,
  });
}
