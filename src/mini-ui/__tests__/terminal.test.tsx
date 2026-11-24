import { beforeEach, describe, expect, it, vi } from "vitest";
import vm from "node:vm";

const replies: string[] = [];
const calls: any[] = [];
vi.mock("@/services/aiProviderService", () => ({
  executeMultiProviderChatStream: vi.fn(async (messages: any[], model: string, onDelta: (d: string) => void) => {
    calls.push(messages);
    const reply = replies.shift() ?? "Tamam.";
    for (const part of reply.match(/.{1,6}/gs) || []) onDelta(part);
    return { text: reply, provider: "fallback", model, keyIndex: 0 };
  }),
}));
vi.mock("@/services/webSearchService", () => ({ shouldAutoWebSearch: (t: string) => /haber/.test(t), performDuckDuckGoSearch: vi.fn(async () => [{ title: "H", url: "https://x.com/h", snippet: "s", source: "x.com" }]), formatSearchResultsForAI: () => "ARAMA", fetchDeepPageContent: vi.fn(async () => null) }));
vi.mock("@/services/weatherService", () => ({ fetchLiveWeather: vi.fn(async () => null) }));
const exec = vi.fn();
vi.mock("@/lib/aiTerminalBridge", () => ({ execTerminal: (c: string) => exec(c) }));

import * as store from "../store";
import { BODY_BUDGET, fitBudget, friendlyError, send } from "../chat";
import { bytesOf } from "../transport";
import { extractBlocks, parseCommand, runCommand, stripBlocks, WORKER_SRC } from "../runner";
import { compressImage } from "../image";

beforeEach(() => { replies.length = 0; calls.length = 0; exec.mockReset(); localStorage.clear(); store.__reset(); vi.unstubAllGlobals(); });

/** WORKER_SRC'yi Node vm içinde, gerçek Worker mesajlaşmasını taklit ederek çalıştırır. */
function fakeWorkerClass() {
  return class FakeWorker {
    onmessage: any; onerror: any; ctx: any; msgs: any[] = [];
    constructor() {
      const ctx: any = {}; ctx.self = ctx; ctx.postMessage = (d: any) => setTimeout(() => this.onmessage?.({ data: d }), 0);
      vm.createContext(ctx); vm.runInContext(WORKER_SRC, ctx); this.ctx = ctx;
    }
    postMessage(code: string) { this.ctx.onmessage({ data: code }); }
    terminate() {}
  };
}
function stubWorker() {
  vi.stubGlobal("Worker", fakeWorkerClass());
  vi.stubGlobal("Blob", class { constructor(public parts: any[]) {} });
  (URL as any).createObjectURL = () => "blob:x"; (URL as any).revokeObjectURL = () => {};
}

describe("komut ayrıştırma", () => {
  it("dil önekini tanır, yoksa bash sayar", () => {
    expect(parseCommand("python: print(1)")).toEqual({ lang: "python", code: "print(1)" });
    expect(parseCommand("js: 1+1")).toEqual({ lang: "node", code: "1+1" });
    expect(parseCommand("ls -la")).toEqual({ lang: "bash", code: "ls -la" });
    expect(parseCommand("echo a: b")).toEqual({ lang: "bash", code: "echo a: b" });
  });
  it("[[TERM]] bloklarını çıkarır ve görünür metinden siler (yarım blok dahil)", () => {
    expect(extractBlocks("Bakalım\n[[TERM: python: print(2+2)]]\nve\n[[TERM: ls]]")).toEqual(["python: print(2+2)", "ls"]);
    expect(stripBlocks("Çalıştırıyorum\n[[TERM: python: print(2+2)]]")).toBe("Çalıştırıyorum");
    expect(stripBlocks("Çalıştırıyorum\n[[TERM: python: pri")).toBe("Çalıştırıyorum");
    expect(stripBlocks("Merhaba [[")).toBe("Merhaba");
    expect(stripBlocks("dizi[0] ve [[1,2]]")).toBe("dizi[0] ve [[1,2]]");
  });
});

describe("Worker kodu (gerçek çalıştırma)", () => {
  const run = async (code: string) => {
    const ctx: any = {}; ctx.self = ctx; let res: any; ctx.postMessage = (d: any) => (res = d);
    vm.createContext(ctx); vm.runInContext(WORKER_SRC, ctx);
    await ctx.onmessage({ data: code });
    return res;
  };
  it("console.log çıktısını toplar, await destekler", async () => {
    expect(await run("console.log('a', 1+1); await Promise.resolve(); console.log({x:1})")).toEqual({ stdout: 'a 2\n{"x":1}', stderr: "", exit: 0 });
  });
  it("hatayı stderr'e yazar ve çıkış kodu 1 verir", async () => {
    const r = await run("console.log('önce'); throw new Error('patladı')");
    expect(r.exit).toBe(1); expect(r.stdout).toBe("önce"); expect(r.stderr).toContain("patladı");
  });
  it("ağ ve import yüzeyleri kapalıdır", async () => {
    const r = await run("console.log(typeof fetch, typeof XMLHttpRequest, typeof WebSocket, typeof importScripts, typeof require)");
    expect(r.stdout).toBe("undefined undefined undefined undefined undefined");
  });
  it("process.stdout.write çalışır", async () => { expect((await run("process.stdout.write('merhaba\\n')")).stdout).toBe("merhaba"); });
});

describe("runCommand", () => {
  it("sandbox çıktısını döndürür", async () => {
    exec.mockResolvedValue({ cmd: "", stdout: "4\n", stderr: "", code: 0 });
    const r = await runCommand("python: print(2+2)");
    expect(exec).toHaveBeenCalledWith("python: print(2+2)");
    expect(r).toMatchObject({ stdout: "4\n", exit: 0, where: "sandbox", lang: "python" });
  });
  it("sandbox yoksa JavaScript tarayıcıda izole çalışır", async () => {
    exec.mockResolvedValue({ cmd: "", stdout: "", stderr: "", code: -1, error: "Failed to fetch" });
    stubWorker();
    const r = await runCommand("node: console.log(6*7)");
    expect(r).toMatchObject({ stdout: "42", exit: 0, where: "tarayici" });
  });
  it("güvenilmeyen içerik girdiyse yerel çalıştırma kapalıdır", async () => {
    exec.mockResolvedValue({ cmd: "", stdout: "", stderr: "", code: -1, error: "Failed to fetch" });
    stubWorker();
    const r = await runCommand("node: console.log(1)", { allowLocal: false });
    expect(r.where).toBe("sandbox"); expect(r.error).toContain("Failed to fetch");
  });
  it("python/bash için yerel yedek yok, hata açıkça döner", async () => {
    exec.mockResolvedValue({ cmd: "", stdout: "", stderr: "", code: -1, error: "exec_failed_401" });
    const r = await runCommand("python: print(1)");
    expect(r.error).toBe("exec_failed_401"); expect(r.where).toBe("sandbox");
  });
  it("ağ istisnasını hataya çevirir", async () => {
    exec.mockRejectedValue(new Error("boom"));
    expect((await runCommand("bash: ls")).error).toBe("boom");
  });
});

describe("sohbette komut çalıştırma döngüsü", () => {
  it("modelin yazdığı komutu çalıştırır, çıktıyı modele geri verir ve sonucu yorumlatır", async () => {
    replies.push("Hemen hesaplıyorum.\n[[TERM: python: print(sum(range(101)))]]", "Toplam 5050 çıktı.");
    exec.mockResolvedValue({ cmd: "", stdout: "5050\n", stderr: "", code: 0 });
    const c = store.createChat();
    const final = await send(c.id, "1'den 100'e kadar topla, çalıştır");
    const m = store.getState().chats[0].msgs[1];
    expect(final).toBe("Toplam 5050 çıktı.");
    expect(m.segs!.map((s) => (s.run ? "run" : "text"))).toEqual(["text", "run", "text"]);
    expect(m.segs![1].run).toMatchObject({ kind: "term", lang: "python", code: "print(sum(range(101)))", out: "5050\n", exit: 0, running: false, where: "sandbox" });
    expect(m.text).not.toContain("[[TERM");
    expect(m.text).toBe("Hemen hesaplıyorum.\n\nToplam 5050 çıktı.");
    const second = calls[1]; const last = second[second.length - 1];
    expect(last.role).toBe("user"); expect(last.content).toContain("5050"); expect(last.content).toContain("[çıkış kodu: 0]");
    expect(second[second.length - 2]).toMatchObject({ role: "assistant" });
  });
  it("aynı yanıttaki birden çok komutu sırayla çalıştırır", async () => {
    replies.push("[[TERM: bash: echo a]]\n[[TERM: bash: echo b]]", "Bitti.");
    exec.mockResolvedValueOnce({ cmd: "", stdout: "a\n", stderr: "", code: 0 }).mockResolvedValueOnce({ cmd: "", stdout: "b\n", stderr: "", code: 0 });
    const c = store.createChat();
    await send(c.id, "iki komut");
    const runs = store.getState().chats[0].msgs[1].segs!.filter((s) => s.run).map((s) => s.run!.out);
    expect(runs).toEqual(["a\n", "b\n"]);
  });
  it("hata çıktısını (stderr/hata) bloğa yazar", async () => {
    replies.push("[[TERM: python: 1/0]]", "Sıfıra bölme hatası.");
    exec.mockResolvedValue({ cmd: "", stdout: "", stderr: "ZeroDivisionError", code: 1 });
    const c = store.createChat();
    await send(c.id, "çalıştır");
    expect(store.getState().chats[0].msgs[1].segs![0].run).toMatchObject({ exit: 1, err: "ZeroDivisionError" });
  });
  it("sonsuz döngüyü en fazla 4 komutla keser", async () => {
    for (let i = 0; i < 10; i++) replies.push("[[TERM: bash: echo x]]");
    exec.mockResolvedValue({ cmd: "", stdout: "x\n", stderr: "", code: 0 });
    const c = store.createChat();
    await send(c.id, "durma");
    expect(exec).toHaveBeenCalledTimes(4);
    expect(store.getState().chats[0].msgs[1].text).not.toContain("[[TERM");
  });
  it("ayar kapalıyken komut çalıştırmaz ve bloğu göstermez", async () => {
    store.setSetting("runCommands", false);
    replies.push("Şunu dene [[TERM: bash: rm -rf /]] tamam");
    const c = store.createChat();
    await send(c.id, "bir şey");
    expect(exec).not.toHaveBeenCalled();
    expect(store.getState().chats[0].msgs[1].text).toBe("Şunu dene  tamam");
  });
  it("web araması sonucu varken yerel JS yedeğini kullanmaz", async () => {
    replies.push("[[TERM: node: console.log(1)]]", "ok");
    exec.mockResolvedValue({ cmd: "", stdout: "", stderr: "", code: -1, error: "Failed to fetch" });
    stubWorker();
    const c = store.createChat();
    await send(c.id, "haber bul ve çalıştır");
    const run = store.getState().chats[0].msgs[1].segs!.find((s) => s.run)!.run!;
    expect(run.where).toBe("sandbox"); expect(run.err).toContain("HATA");
  });
});

describe("istek boyutu bütçesi", () => {
  const big = (n: number) => "x".repeat(n);
  it("en eski mesajları atarak bütçeye sığdırır, son mesajı korur", () => {
    const msgs: any[] = [{ role: "user", content: big(100_000) }, { role: "assistant", content: big(100_000) }, { role: "user", content: big(100_000) }, { role: "user", content: "son" }];
    const out = fitBudget(msgs);
    expect(JSON.stringify(out).length).toBeLessThanOrEqual(BODY_BUDGET);
    expect(out[out.length - 1].content).toBe("son");
  });
  it("tek dev mesajı kısaltır", () => {
    const out = fitBudget([{ role: "user", content: big(400_000) }] as any);
    expect(JSON.stringify(out).length).toBeLessThanOrEqual(BODY_BUDGET + 100);
    expect(String(out[0].content)).toContain("kısaltıldı");
  });
  it("küçük istekte dokunmaz", () => { const m = [{ role: "user", content: "a" }] as any; expect(fitBudget(m)).toEqual(m); });
  it("sunucu 413 hatasını anlaşılır Türkçeye çevirir", () => {
    expect(friendlyError(new Error('{"error":"Body too large (>256 KB)."}'))).toContain("boyut sınırını");
    expect(friendlyError(new Error('Gövde çok büyük. Maksimum 10 KB gönderilebilir.'))).toContain("boyut sınırını");
    expect(friendlyError(new Error("Failed to fetch"))).toContain("Bağlantı");
    expect(friendlyError(new Error("kaboom"))).toContain("kaboom");
  });
  it("görsel ve metin eki bütçeyi aşmaz", async () => {
    const c = store.createChat();
    await send(c.id, "bak", [{ name: "a.txt", kind: "text", data: big(300_000), size: 1 }]);
    expect(bytesOf(calls[0])).toBeLessThanOrEqual(9_000);
  });
});

describe("görsel küçültme", () => {
  const file = (bytes: number) => new File([new Uint8Array(bytes)], "foto.jpg", { type: "image/jpeg" });
  it("zaten küçük görseli olduğu gibi bırakır", async () => { expect(await compressImage(file(1000))).toMatch(/^data:image\/jpeg;base64,/); });
  it("büyük görseli kalite ve boyut düşürerek hedefe indirir", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 4000, height: 3000 })));
    const sizes: number[] = [];
    const ctx = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
    const cv: any = { width: 0, height: 0, getContext: () => ctx, toDataURL: (_t: string, q: number) => { const n = Math.round((cv.width * cv.height * q) / 8); sizes.push(n); return "data:image/jpeg;base64," + "A".repeat(n); } };
    const spy = vi.spyOn(document, "createElement").mockReturnValue(cv);
    const out = await compressImage(file(900_000));
    spy.mockRestore();
    expect(out.length).toBeLessThanOrEqual(90_000);
    expect(Math.max(cv.width, cv.height)).toBeLessThanOrEqual(1280);
    expect(sizes.length).toBeGreaterThan(1);
  });
  it("küçültemezse anlaşılır hata verir", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 4000, height: 3000 })));
    const cv: any = { width: 0, height: 0, getContext: () => ({ fillRect() {}, drawImage() {} }), toDataURL: () => "data:image/jpeg;base64," + "A".repeat(500_000) };
    const spy = vi.spyOn(document, "createElement").mockReturnValue(cv);
    await expect(compressImage(file(900_000))).rejects.toThrow(/küçült/);
    spy.mockRestore();
  });
});
