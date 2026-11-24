import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: any[] = [];
let chatImpl: (m: any[]) => Promise<any>;
vi.mock("@/services/aiProviderService", () => ({
  executeMultiProviderChatStream: vi.fn(async (messages: any[], model: string, onDelta: (d: string) => void) => { calls.push(messages); return chatImpl(messages).then((t) => { onDelta(t); return { text: t, provider: "p", model, keyIndex: 0 }; }); }),
}));
vi.mock("@/services/webSearchService", () => ({ shouldAutoWebSearch: () => false, performDuckDuckGoSearch: vi.fn(async () => []), formatSearchResultsForAI: () => "", fetchDeepPageContent: vi.fn(async () => null) }));
vi.mock("@/services/weatherService", () => ({ fetchLiveWeather: vi.fn(async () => null) }));
vi.mock("@/lib/aiTerminalBridge", () => ({ execTerminal: vi.fn(async () => ({ cmd: "", stdout: "", stderr: "", code: 0 })) }));

import * as store from "../store";
import { send } from "../chat";
import { bytesOf, CHAT_BODY_BYTES, clipBytes, mobileChatStream, packHistory, packLast, streamChat } from "../transport";

const sse = (...lines: string[]) => { const enc = new TextEncoder(); return new Response(new ReadableStream({ start(c) { lines.forEach((l) => c.enqueue(enc.encode(l))); c.close(); } }), { status: 200 }); };
beforeEach(() => { calls.length = 0; chatImpl = async () => "Tamam."; localStorage.clear(); store.__reset(); vi.unstubAllGlobals(); });

describe("bayt hesabı", () => {
  it("Türkçe karakterler 2 bayt sayılır ve kısaltma bayt sınırına uyar", () => {
    expect(bytesOf("ğüşiöç")).toBe(11);
    const out = clipBytes("ş".repeat(1000), 101);
    expect(bytesOf(out)).toBeLessThanOrEqual(101);
    expect(out).toContain("kısaltıldı");
    expect(clipBytes("kısa", 100)).toBe("kısa");
  });
  it("packLast: kullanıcı metni her zaman kalır, ek veriler önce kısılır", () => {
    const out = packLast({ ctx: "C".repeat(2000), user: "SORU", texts: "T".repeat(8000), extra: "E".repeat(8000) }, 3_000);
    expect(bytesOf(out)).toBeLessThanOrEqual(3_000);
    expect(out).toContain("SORU");
  });
  it("packHistory: en yeniler korunur, ilk mesaj user olur, bütçeye sığar", () => {
    const hist = Array.from({ length: 40 }, (_, i) => ({ role: (i % 2 ? "assistant" : "user") as any, content: `m${i} ` + "ğ".repeat(900) }));
    const out = packHistory(hist, 3_000);
    expect(bytesOf(out)).toBeLessThanOrEqual(3_400);
    expect(out[0].role).toBe("user");
    expect(String(out[out.length - 1].content)).toContain("m39");
  });
});

describe("sunucu 10 KB kapısı (sahip olmayan IP)", () => {
  it("uzun geçmiş + uzun kalıcı talimat + yönergeler olsa bile istek 10 KB'ı aşmaz ve mesaj gider", async () => {
    // Sunucu gibi davran: gövde 10 KB'ı aşarsa hata ver
    chatImpl = async (m) => { if (bytesOf({ messages: m, model: "joy" }) > 10 * 1024) throw new Error("Gövde çok büyük. Maksimum 10 KB gönderilebilir."); return "Cevap geldi"; };
    store.setSetting("instructions", "Türkçe ve çok ayrıntılı yaz. ".repeat(100));
    store.patchSkill("s-ozet", (s) => ({ ...s, on: true })); store.patchSkill("s-kod", (s) => ({ ...s, on: true })); store.setSetting("design", "vivid");
    const c = store.createChat();
    for (let i = 0; i < 30; i++) { store.addMsg(c.id, { id: "u" + i, role: "user", text: "Uzun soru ğüşiöç ".repeat(120), at: i }); store.addMsg(c.id, { id: "a" + i, role: "assistant", text: "Uzun cevap ğüşiöç ".repeat(120), at: i }); }
    const out = await send(c.id, "yeni soru: şu dosyayı özetle " + "ş".repeat(1500), [{ name: "x.txt", kind: "text", data: "veri ".repeat(20000), size: 1 }]);
    expect(out).toBe("Cevap geldi");
    expect(bytesOf({ messages: calls[0], model: "joy" })).toBeLessThanOrEqual(10 * 1024);
    expect(String(calls[0][calls[0].length - 1].content)).toContain("yeni soru");
  });
  it("kısa sohbet yine /chatrequest hattından gider", async () => {
    const out = await send(store.createChat().id, "Merhaba");
    expect(out).toBe("Tamam."); expect(calls.length).toBe(1);
  });
});

describe("yönlendirme: /chatrequest ↔ /api/mobile-chat", () => {
  it("görsel varsa doğrudan mobile-chat'e gider", async () => {
    const f = vi.fn(async () => sse('data: {"choices":[{"delta":{"content":"a"}}]}\n\n', 'data: {"choices":[{"delta":{"content":"b"}}]}\n\n', "data: [DONE]\n\n"));
    vi.stubGlobal("fetch", f);
    const r = await streamChat([{ role: "user", content: [{ type: "text", text: "x" }, { type: "image_url", image_url: { url: "data:image/png;base64,AA" } }] }], "joy", () => {}, "Low");
    expect(r).toEqual({ text: "ab", via: "mobile" }); expect(calls.length).toBe(0);
    expect((f.mock.calls[0] as any[])[0]).toBe("/api/mobile-chat");
  });
  it("istek 8,8 KB'ı aşarsa mobile-chat'e gider", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => sse('data: {"choices":[{"delta":{"content":"ok"}}]}\n\n')));
    const r = await streamChat([{ role: "user", content: "a".repeat(CHAT_BODY_BYTES + 100) }], "fast", () => {}, "Low");
    expect(r.via).toBe("mobile");
  });
  it("/chatrequest sunucudan boyut hatası dönerse mobile-chat'e düşer; başka hata aynen fırlar", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => sse('data: {"choices":[{"delta":{"content":"yedek"}}]}\n\n')));
    chatImpl = async () => { throw new Error("Gövde çok büyük. Maksimum 10 KB gönderilebilir."); };
    expect((await streamChat([{ role: "user", content: "kısa" }], "joy", () => {}, "Low")).text).toBe("yedek");
    chatImpl = async () => { throw new Error("kaboom"); };
    await expect(streamChat([{ role: "user", content: "kısa" }], "joy", () => {}, "Low")).rejects.toThrow("kaboom");
  });
  it("mobile-chat HTTP hatasında sunucunun mesajını fırlatır", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "Rate limit exceeded." }), { status: 429 })));
    await expect(mobileChatStream([{ role: "user", content: "x" }], "joy", () => {})).rejects.toThrow("Rate limit");
  });
  it("SSE parçaları satır ortasından bölünse bile doğru birleşir", async () => {
    const enc = new TextEncoder(); const full = 'data: {"choices":[{"delta":{"content":"Mer"}}]}\n\ndata: {"choices":[{"delta":{"content":"haba"}}]}\n\ndata: [DONE]\n\n';
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new ReadableStream({ start(c) { for (let i = 0; i < full.length; i += 7) c.enqueue(enc.encode(full.slice(i, i + 7))); c.close(); } }), { status: 200 })));
    const got: string[] = [];
    expect((await mobileChatStream([{ role: "user", content: "x" }], "joy", (d) => got.push(d))).text).toBe("Merhaba");
    expect(got).toEqual(["Mer", "haba"]);
  });
});
