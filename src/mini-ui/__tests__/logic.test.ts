import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: any[] = [];
vi.mock("@/services/aiProviderService", () => ({
  executeMultiProviderChatStream: vi.fn(async (messages: any[], model: string, onDelta: (d: string) => void, effort?: string) => {
    calls.push({ messages, model, effort });
    const reply = "Merhaba! Ben Mini.\n\n```html\n<h1>Selam</h1>\n<p>a</p>\n<p>b</p>\n<p>c</p>\n```";
    for (const part of reply.match(/.{1,8}/gs) || []) onDelta(part);
    return { text: reply, provider: "fallback", model, keyIndex: 0 };
  }),
}));
vi.mock("@/services/webSearchService", () => ({
  shouldAutoWebSearch: (t: string) => /dolar|haber/.test(t),
  performDuckDuckGoSearch: vi.fn(async () => [{ title: "Dolar bugün", url: "https://ornek.com/dolar", snippet: "34 TL", source: "ornek.com" }]),
  formatSearchResultsForAI: (q: string, r: any[]) => `ARAMA(${q}):${r.map((x) => x.title).join(",")}`,
  fetchDeepPageContent: vi.fn(async (u: string) => `SAYFA:${u}`),
}));
vi.mock("@/lib/aiTerminalBridge", () => ({ execTerminal: vi.fn(async () => ({ cmd: "", stdout: "", stderr: "", code: 0 })) }));
vi.mock("@/services/weatherService", () => ({ fetchLiveWeather: vi.fn(async () => ({ city: "Gaziantep", country: "Türkiye", formattedSummary: "Gaziantep 21°C açık" })) }));

import * as store from "../store";
import { buildContext, editAndResend, retry, send } from "../chat";
import { decodeChat, encodeChat, shareLink } from "../share";

const lastCall = () => calls[calls.length - 1];
const lastUserContent = () => lastCall().messages[lastCall().messages.length - 1].content;

beforeEach(() => { calls.length = 0; localStorage.clear(); store.__reset(); });

describe("depo", () => {
  it("sohbet oluşturur, sabitler, projeye ekler, siler", () => {
    const p = store.addProject("Okul");
    const c = store.createChat("Deneme", p.id);
    store.togglePin(c.id);
    expect(store.getState().chats[0]).toMatchObject({ pinned: true, project: p.id });
    store.deleteProject(p.id);
    expect(store.getState().chats[0].project).toBeNull();
    store.deleteChats([c.id]);
    expect(store.getState().chats).toHaveLength(0);
  });
  it("ayarlar localStorage'a yazılır ve geri yüklenir", () => {
    store.setSetting("theme", "dark");
    expect(JSON.parse(localStorage.getItem("mini_ui_v1")!).settings.theme).toBe("dark");
  });
  it("kod bloklarını yapıt olarak çıkarır", () => {
    const c = store.createChat("x");
    store.addMsg(c.id, { id: "m1", role: "assistant", at: 1, text: "```html\n<a>\n</a>\n```\n```js\nlet a=1\n```" });
    const arts = store.extractArtifacts(store.getState().chats[0]);
    expect(arts.map((a) => a.lang)).toEqual(["html"]); // kısa js bloğu yapıt sayılmaz
    expect(arts[0].title).toMatch(/\.html$/);
  });
  it("dışa aktarma geçerli JSON üretir", () => {
    store.createChat("a");
    expect(JSON.parse(store.exportAll()).chats).toHaveLength(1);
  });
});

describe("paylaşım bağlantısı", () => {
  it("sıkıştırıp geri çözer (Türkçe karakterlerle)", async () => {
    const data = { t: "Şğüöçİ başlık", m: [{ r: "u" as const, x: "Merhaba ğüşiöç 🙂" }, { r: "a" as const, x: "Selam!\n```js\nx\n```" }] };
    const tok = await encodeChat(data);
    expect(await decodeChat(tok)).toEqual(data);
  });
  it("sıkıştırma yoksa düz kodlamaya düşer", async () => {
    const orig = (globalThis as any).CompressionStream;
    (globalThis as any).CompressionStream = undefined;
    const tok = await encodeChat({ t: "a", m: [{ r: "u", x: "b" }] });
    (globalThis as any).CompressionStream = orig;
    expect(tok.startsWith("p.")).toBe(true);
    expect((await decodeChat(tok))?.m[0].x).toBe("b");
  });
  it("bozuk bağlantıyı reddeder", async () => { expect(await decodeChat("g.@@@")).toBeNull(); expect(await decodeChat("zzz")).toBeNull(); });
  it("shareLink /yeni/paylasilan#d= üretir", async () => {
    expect(await shareLink("t", [{ role: "user", text: "a" }])).toMatch(/\/yeni\/paylasilan#d=[gp]\./);
  });
});

describe("sohbet hattı (send)", () => {
  it("akışlı yanıtı kaydeder, başlığı ilk mesajdan alır, model ve çabayı iletir", async () => {
    store.setSetting("model", "fast"); store.setSetting("effort", "Maksimum");
    const c = store.createChat();
    const out = await send(c.id, "Selam Mini nasılsın");
    const chat = store.getState().chats[0];
    expect(out).toContain("Ben Mini");
    expect(chat.title).toBe("Selam Mini nasılsın");
    expect(chat.msgs.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(lastCall()).toMatchObject({ model: "fast", effort: "Max Effort" });
  });
  it("kalıcı talimat, meslek, proje talimatı ve etkin yetenek son mesaja gömülür", async () => {
    store.setSetting("instructions", "Hep kısa yaz"); store.setSetting("job", "Öğrenci");
    const p = store.addProject("P"); store.patchProject(p.id, (x) => ({ ...x, instructions: "Matematik odaklı" }));
    store.patchSkill("s-ozet", (s) => ({ ...s, on: true }));
    store.setSetting("design", "dark");
    const c = store.createChat("Yeni sohbet", p.id);
    await send(c.id, "2+2 kaç");
    const t = lastUserContent() as string;
    expect(t).toContain("Hep kısa yaz"); expect(t).toContain("Öğrenci"); expect(t).toContain("Matematik odaklı");
    expect(t).toContain("Özetleyici"); expect(t).toContain("koyu zemin"); expect(t.endsWith("2+2 kaç")).toBe(true);
    expect(store.getState().chats[0].msgs[0].text).toBe("2+2 kaç"); // arayüzde ham metin görünür
  });
  it("web araması: kaynakları araç kaydı olarak saklar ve isteme ekler", async () => {
    const c = store.createChat();
    await send(c.id, "dolar kaç oldu");
    const a = store.getState().chats[0].msgs[1];
    expect(a.tools?.[0]).toMatchObject({ name: "Web'de arandı" });
    expect(a.tools?.[0].sources?.[0].url).toBe("https://ornek.com/dolar");
    expect(lastUserContent()).toContain("ARAMA(dolar kaç oldu):Dolar bugün");
  });
  it("web araması kapalıyken aramaz", async () => {
    store.setSetting("webSearch", false);
    const c = store.createChat();
    await send(c.id, "dolar kaç oldu");
    expect(store.getState().chats[0].msgs[1].tools).toBeUndefined();
  });
  it("hava durumu ve sayfa okuyucu eklentileri çalışır", async () => {
    const c = store.createChat();
    await send(c.id, "Gaziantep hava durumu nasıl? bak https://ornek.com/x");
    const tools = store.getState().chats[0].msgs[1].tools!.map((t) => t.name);
    expect(tools).toEqual(expect.arrayContaining(["Hava durumu", "Sayfa okundu"]));
    expect(lastUserContent()).toContain("Gaziantep 21°C açık");
    expect(lastUserContent()).toContain("SAYFA:https://ornek.com/x");
  });
  it("metin eki isteme girer; görsel image_url parçası olur ve /api/mobile-chat yoluyla gider", async () => {
    const sent: any[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: any) => {
      sent.push({ url, body: JSON.parse(init.body) });
      const enc = new TextEncoder();
      return new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"Görsel tamam"}}]}\n\ndata: [DONE]\n\n')); c.close(); } }), { status: 200 });
    }));
    const c = store.createChat();
    const out = await send(c.id, "incele", [{ name: "a.txt", kind: "text", data: "GİZLİ-İÇERİK", size: 3 }, { name: "r.png", kind: "image", data: "data:image/png;base64,AAAA", size: 4 }]);
    vi.unstubAllGlobals();
    expect(out).toBe("Görsel tamam");
    expect(sent[0].url).toBe("/api/mobile-chat");
    const content = sent[0].body.messages[sent[0].body.messages.length - 1].content;
    expect(content[0].text).toContain("GİZLİ-İÇERİK");
    expect(content[1]).toEqual({ type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } });
    expect(calls.length).toBe(0); // /chatrequest hiç çağrılmadı
  });
  it("hata olursa kullanıcıya anlaşılır mesaj bırakır", async () => {
    const mod: any = await import("@/services/aiProviderService");
    mod.executeMultiProviderChatStream.mockRejectedValueOnce(new Error("ağ yok"));
    const c = store.createChat();
    await send(c.id, "merhaba");
    expect(store.getState().chats[0].msgs[1].text).toContain("Bir hata oluştu");
  });
  it("mesaj düzenleyince o noktadan sonrası silinip yeniden gönderilir", async () => {
    const c = store.createChat();
    await send(c.id, "ilk");
    await send(c.id, "ikinci");
    const second = store.getState().chats[0].msgs[2];
    await editAndResend(c.id, second.id, "ikinci (düzeltildi)");
    const texts = store.getState().chats[0].msgs.filter((m) => m.role === "user").map((m) => m.text);
    expect(texts).toEqual(["ilk", "ikinci (düzeltildi)"]);
    expect(store.getState().chats[0].msgs).toHaveLength(4);
  });
  it("yeniden dene son yanıtı değiştirir", async () => {
    const c = store.createChat();
    await send(c.id, "bir şey");
    const before = calls.length;
    await retry(c.id);
    expect(calls.length).toBe(before + 1);
    expect(store.getState().chats[0].msgs).toHaveLength(2);
  });
  it("buildContext: komut çalıştırma kapalı ve ayar yokken boş döner", () => { store.setSetting("runCommands", false); expect(buildContext(store.createChat())).toBe(""); });
  it("buildContext: komut çalıştırma açıkken [[TERM]] yönergesi eklenir", () => { expect(buildContext(store.createChat())).toContain("[[TERM:"); });
});
