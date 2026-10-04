// Mini AI Kredi Sistemi: 25 Günlük Ücretsiz PRO Plan Kampanyası (Günlük 5000 Kredi)
import { toast } from "sonner";

const KEY = "mini_credits_v4";
const PROMO_KEY = "mini_promo_unlimited";
const CUSTOM_DAILY_KEY = "mini_custom_daily_credits";
const DAILY_NOTIF_KEY = "mini_daily_5000_notif_date";

// 27 Ağustos 2026 saat 09:43'ten itibaren 25 tam gün:
// 25. günü 26. güne bağlayan gece saat 00:00 (21 Eylül 2026 00:00 TSİ)
export const PROMO_CAMPAIGN_START = 1787813000000;
export const PROMO_CAMPAIGN_END = 1789938000000; // 21 Eylül 2026 00:00 TSİ
export const PROMO_DAILY_CREDITS = 5000;
export const DEFAULT_DAILY_CREDITS = 50;
export const REFILL_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 Saat

export function isProCampaignActive(): boolean {
  return Date.now() < PROMO_CAMPAIGN_END;
}

export function getCampaignCountdown() {
  const now = Date.now();
  const diff = Math.max(0, PROMO_CAMPAIGN_END - now);
  const isExpired = diff <= 0;

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    isActive: !isExpired,
    isExpired,
    days,
    hours,
    minutes,
    seconds,
    totalMs: diff,
    formatted: isExpired
      ? "Kampanya Sona Erdi"
      : `${days}g ${hours}sa ${minutes}dk ${seconds}sn`,
    formattedDetailed: isExpired
      ? "Kampanya Sona Erdi"
      : `${days} gün ${hours} saat ${minutes} dakika ${seconds} saniye`,
  };
}

export function getMaxDailyCredits(): number {
  if (isProCampaignActive()) {
    return PROMO_DAILY_CREDITS; // 25 gün boyunca 5000 Kredi
  }
  try {
    const custom = localStorage.getItem(CUSTOM_DAILY_KEY);
    if (custom) {
      const num = parseInt(custom, 10);
      if (!isNaN(num) && num > 0) return num;
    }
  } catch {}
  return DEFAULT_DAILY_CREDITS;
}

export function setCustomDailyCredits(amount: number) {
  try {
    localStorage.setItem(CUSTOM_DAILY_KEY, amount.toString());
  } catch {}
  const s = readState();
  s.count = amount;
  writeState(s);
}

export type CreditState = {
  count: number;
  nextRefillTime: number; // Unix timestamp
  lastDailyResetDate?: string;
};

export type CreditInfo = {
  count: number;
  max: number;
  nextRefillIn: number; // ms remaining
  nextRefillTime: number; // timestamp
  unlimited: boolean;
  isProCampaign: boolean;
  campaignCountdown: string;
  demoMessage: string;
};

function getTodayDateStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;
}

function readState(): CreditState {
  const maxDaily = getMaxDailyCredits();
  const todayStr = getTodayDateStr();

  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.count === "number" && typeof parsed.nextRefillTime === "number") {
        return parsed;
      }
    }
  } catch {}

  const initialNextRefill = Date.now() + REFILL_INTERVAL_MS;
  const initial: CreditState = {
    count: maxDaily,
    nextRefillTime: initialNextRefill,
    lastDailyResetDate: todayStr,
  };
  writeState(initial);
  return initial;
}

function writeState(s: CreditState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

export function isUnlimited(): boolean {
  // The campaign increases the daily allowance, but does not make requests free.
  return localStorage.getItem(PROMO_KEY) === "1";
}

export function setUnlimited(on: boolean) {
  if (on) localStorage.setItem(PROMO_KEY, "1");
  else localStorage.removeItem(PROMO_KEY);
}

export function checkAndNotifyDailyCredits() {
  try {
    if (!isProCampaignActive()) return;
    const todayStr = getTodayDateStr();
    const lastNotif = localStorage.getItem(DAILY_NOTIF_KEY);

    if (lastNotif !== todayStr) {
      localStorage.setItem(DAILY_NOTIF_KEY, todayStr);
      setTimeout(() => {
        toast.success(
          "🎁 Pro Plan Kampanyası: Hesabınıza günlük 5000 kredi tanımlanmıştır!",
          {
            duration: 5500,
            description: "25 gün boyunca her gün 5000 kredi ücretsiz olarak yenilenir.",
          }
        );
      }, 1000);
    }
  } catch {}
}

export function getCredits(): CreditInfo {
  const s = readState();
  const now = Date.now();
  const maxDaily = getMaxDailyCredits();
  const campaign = getCampaignCountdown();
  const todayStr = getTodayDateStr();

  // Günlük döngü kontrolü: 24 saat veya yeni gün gelince kredileri 5000'e yenile
  if (now >= s.nextRefillTime || s.lastDailyResetDate !== todayStr) {
    const elapsedSinceRefill = Math.max(0, now - s.nextRefillTime);
    const passedCycles = Math.floor(elapsedSinceRefill / REFILL_INTERVAL_MS) + 1;

    s.count = maxDaily;
    s.lastDailyResetDate = todayStr;
    s.nextRefillTime = s.nextRefillTime + passedCycles * REFILL_INTERVAL_MS;
    writeState(s);

    checkAndNotifyDailyCredits();
  }

  const remainingMs = Math.max(0, s.nextRefillTime - now);

  return {
    count: s.count,
    max: maxDaily,
    nextRefillIn: remainingMs,
    nextRefillTime: s.nextRefillTime,
    unlimited: isUnlimited(),
    isProCampaign: isProCampaignActive(),
    campaignCountdown: campaign.formatted,
    demoMessage: isProCampaignActive()
      ? `PRO Plan aktif! Günlük ${maxDaily} kredi her gün yenilenir. Kalan: ${campaign.formattedDetailed}`
      : `${maxDaily} kredi günlük olarak her 24 saatte bir otomatik yenilenir.`,
  };
}

export function addCredits(amount: number) {
  const s = readState();
  s.count = (s.count || 0) + amount;
  writeState(s);
}

export function spendCredit(amount: number = 1): boolean {
  if (isUnlimited()) return true;

  const current = getCredits();
  if (current.count < amount) return false;

  const s = readState();
  s.count = Math.max(0, s.count - amount);
  writeState(s);
  return true;
}

export function formatTimeLeftDetailed(ms: number): string {
  if (ms <= 0) return "Şimdi yenileniyor...";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  if (h > 0) {
    return `${h} sa ${m.toString().padStart(2, "0")} dk ${s.toString().padStart(2, "0")} sn`;
  }
  return `${m} dk ${s.toString().padStart(2, "0")} sn`;
}

export function formatTimeLeftShort(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function initDemoCredits() {
  getCredits();
  checkAndNotifyDailyCredits();
}

// ─── Video Üretim Günlük Kota ────────────────────────────────────────────────
const VIDEO_QUOTA_KEY = "mini_daily_video_count";
const VIDEO_QUOTA_DATE_KEY = "mini_daily_video_date";
export const MAX_DAILY_VIDEOS = 2;

export function getVideoQuota(): { used: number; remaining: number; canGenerate: boolean } {
  try {
    const todayStr = getTodayDateStr();
    const savedDate = localStorage.getItem(VIDEO_QUOTA_DATE_KEY);
    if (savedDate !== todayStr) {
      localStorage.setItem(VIDEO_QUOTA_DATE_KEY, todayStr);
      localStorage.setItem(VIDEO_QUOTA_KEY, "0");
    }
    const used = parseInt(localStorage.getItem(VIDEO_QUOTA_KEY) || "0", 10);
    const remaining = Math.max(0, MAX_DAILY_VIDEOS - used);
    return { used, remaining, canGenerate: remaining > 0 };
  } catch {
    return { used: 0, remaining: MAX_DAILY_VIDEOS, canGenerate: true };
  }
}

export function recordVideoGeneration(): void {
  try {
    const todayStr = getTodayDateStr();
    localStorage.setItem(VIDEO_QUOTA_DATE_KEY, todayStr);
    const used = parseInt(localStorage.getItem(VIDEO_QUOTA_KEY) || "0", 10);
    localStorage.setItem(VIDEO_QUOTA_KEY, (used + 1).toString());
  } catch {}
}
