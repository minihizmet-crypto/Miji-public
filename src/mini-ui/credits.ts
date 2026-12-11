export const DAILY_FREE_CREDITS = 450;
export const MIN_MESSAGE_CREDITS = 5;
export const MAX_MESSAGE_CREDITS = 20;
export const DAILY_CREDITS_STORAGE_KEY = "mini_yeni_daily_credits_v1";
export const DAILY_CREDITS_EVENT = "mini:yeni-credits-updated";

type PersistedCredits = {
  day: string;
  balance: number;
};

export type DailyCreditStatus = {
  balance: number;
  limit: number;
  day: string;
  resetsAt: number;
};

export type CreditReservation = {
  id: string;
  day: string;
  amount: number;
};

export type CreditAttachment = {
  kind: "image" | "text";
  data: string;
};

const closedReservations = new Set<string>();
let memoryFallback: PersistedCredits | null = null;

function localDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getNextLocalMidnight(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
}

function makeFreshState(day: string): PersistedCredits {
  return { day, balance: DAILY_FREE_CREDITS };
}

function isPersistedCredits(value: unknown): value is PersistedCredits {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<PersistedCredits>;
  return typeof candidate.day === "string"
    && /^\d{4}-\d{2}-\d{2}$/.test(candidate.day)
    && Number.isInteger(candidate.balance)
    && (candidate.balance as number) >= 0
    && (candidate.balance as number) <= DAILY_FREE_CREDITS;
}

function readPersisted(day: string): PersistedCredits {
  try {
    const raw = window.localStorage.getItem(DAILY_CREDITS_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isPersistedCredits(parsed) && parsed.day === day) {
        memoryFallback = parsed;
        return parsed;
      }
    }
    const fresh = makeFreshState(day);
    writePersisted(fresh);
    return fresh;
  } catch {
    if (memoryFallback?.day === day) return memoryFallback;
    const fresh = makeFreshState(day);
    memoryFallback = fresh;
    return fresh;
  }
}

function writePersisted(state: PersistedCredits): void {
  memoryFallback = state;
  try {
    window.localStorage.setItem(DAILY_CREDITS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Keep this tab functional if browser storage is unavailable; persistence cannot be guaranteed.
  }
  try {
    window.dispatchEvent(new CustomEvent(DAILY_CREDITS_EVENT));
  } catch {
    // The state is still readable from storage even if events are unavailable.
  }
}

export function getDailyCredits(now = new Date()): DailyCreditStatus {
  const day = localDayKey(now);
  const persisted = readPersisted(day);
  return {
    balance: persisted.balance,
    limit: DAILY_FREE_CREDITS,
    day,
    resetsAt: getNextLocalMidnight(now),
  };
}

/**
 * Message cost is a predictable client-side estimate, not a provider-token invoice:
 * short 5, normal 8, long 12, very long 16, oversized/vision 20.
 * Agent and maximum-effort requests have a 16-credit floor.
 */
export function estimateMessageCredits(
  text: string,
  attachments: CreditAttachment[] = [],
  options: { mode?: string; effort?: string } = {},
): number {
  if (attachments.some((attachment) => attachment.kind === "image")) return MAX_MESSAGE_CREDITS;

  const textLength = Math.max(0, text.trim().length)
    + attachments.filter((attachment) => attachment.kind === "text")
      .reduce((total, attachment) => total + attachment.data.length, 0);

  let cost = textLength <= 120 ? 5
    : textLength <= 500 ? 8
      : textLength <= 1_500 ? 12
        : textLength <= 4_000 ? 16
          : 20;

  if (options.mode === "agent" || options.effort === "Maksimum") {
    cost = Math.max(cost, 16);
  }
  return Math.min(MAX_MESSAGE_CREDITS, Math.max(MIN_MESSAGE_CREDITS, cost));
}

export function reserveDailyCredits(amount: number, now = new Date()): CreditReservation | null {
  if (!Number.isInteger(amount) || amount < MIN_MESSAGE_CREDITS || amount > MAX_MESSAGE_CREDITS) {
    throw new RangeError(`Credit amount must be an integer from ${MIN_MESSAGE_CREDITS} to ${MAX_MESSAGE_CREDITS}.`);
  }

  const status = getDailyCredits(now);
  if (status.balance < amount) return null;

  writePersisted({ day: status.day, balance: status.balance - amount });
  return { id: `${status.day}:${Date.now()}:${Math.random().toString(36).slice(2)}`, day: status.day, amount };
}

export function settleDailyCredits(reservation: CreditReservation): void {
  closedReservations.add(reservation.id);
}

/** Refund only an un-settled reservation on the same local calendar day. */
export function refundDailyCredits(reservation: CreditReservation, now = new Date()): void {
  if (closedReservations.has(reservation.id)) return;
  closedReservations.add(reservation.id);
  const current = getDailyCredits(now);
  if (current.day !== reservation.day) return;
  writePersisted({ day: current.day, balance: Math.min(DAILY_FREE_CREDITS, current.balance + reservation.amount) });
}
