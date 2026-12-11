import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DAILY_CREDITS_STORAGE_KEY,
  DAILY_FREE_CREDITS,
  estimateMessageCredits,
  getDailyCredits,
  refundDailyCredits,
  reserveDailyCredits,
  settleDailyCredits,
} from "./credits";

const at = (value: string) => new Date(value);

beforeEach(() => {
  localStorage.clear();
  vi.useRealTimers();
});

describe("daily free credits", () => {
  it("starts every new local calendar day with 450 credits", () => {
    const today = at("2026-12-11T12:00:00");
    expect(getDailyCredits(today)).toMatchObject({ balance: 450, limit: DAILY_FREE_CREDITS, day: "2026-12-11" });
    const nextDay = at("2026-12-12T00:00:00");
    expect(getDailyCredits(nextDay)).toMatchObject({ balance: 450, day: "2026-12-12" });
  });

  it("persists a spend during the day and refills at the next local date", () => {
    const today = at("2026-12-11T10:00:00");
    const receipt = reserveDailyCredits(20, today);
    expect(receipt).not.toBeNull();
    expect(getDailyCredits(today).balance).toBe(430);
    expect(getDailyCredits(at("2026-12-12T00:01:00")).balance).toBe(450);
  });

  it("refuses overspending and only accepts message costs from 5 through 20", () => {
    const receipt = reserveDailyCredits(20, at("2026-12-11T12:00:00"));
    expect(receipt).not.toBeNull();
    expect(reserveDailyCredits(20, at("2026-12-11T12:00:00"))).not.toBeNull();
    expect(() => reserveDailyCredits(4)).toThrow(RangeError);
    expect(() => reserveDailyCredits(21)).toThrow(RangeError);
    expect(getDailyCredits(at("2026-12-11T12:00:00")).balance).toBe(410);
  });

  it("refunds failed requests once, but never carries refunds into a new day", () => {
    const now = at("2026-12-11T12:00:00");
    const receipt = reserveDailyCredits(12, now)!;
    refundDailyCredits(receipt, now);
    refundDailyCredits(receipt, now);
    expect(getDailyCredits(now).balance).toBe(450);

    const next = reserveDailyCredits(8, now)!;
    refundDailyCredits(next, at("2026-12-12T00:00:01"));
    expect(getDailyCredits(at("2026-12-12T00:00:01")).balance).toBe(450);
  });

  it("does not refund a settled successful request", () => {
    const now = at("2026-12-11T12:00:00");
    const receipt = reserveDailyCredits(5, now)!;
    settleDailyCredits(receipt);
    refundDailyCredits(receipt, now);
    expect(getDailyCredits(now).balance).toBe(445);
  });

  it("recovers safely from malformed or out-of-range stored state", () => {
    localStorage.setItem(DAILY_CREDITS_STORAGE_KEY, JSON.stringify({ day: "2026-12-11", balance: 9999 }));
    expect(getDailyCredits(at("2026-12-11T12:00:00")).balance).toBe(450);
  });
});

describe("message credit estimate", () => {
  it("uses predictable 5–20 credit tiers by submitted message length", () => {
    expect(estimateMessageCredits("Hi" )).toBe(5);
    expect(estimateMessageCredits("x".repeat(121))).toBe(8);
    expect(estimateMessageCredits("x".repeat(501))).toBe(12);
    expect(estimateMessageCredits("x".repeat(1_501))).toBe(16);
    expect(estimateMessageCredits("x".repeat(4_001))).toBe(20);
  });

  it("charges the maximum for images and a higher floor for agent/maximum effort", () => {
    expect(estimateMessageCredits("Görselde ne var?", [{ kind: "image", data: "data:image/png;base64,xx" }])).toBe(20);
    expect(estimateMessageCredits("Hi", [], { mode: "agent" })).toBe(16);
    expect(estimateMessageCredits("Hi", [], { effort: "Maksimum" })).toBe(16);
  });
});
