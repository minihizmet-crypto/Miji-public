import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

type Script = (onEvent: (snap: any[]) => void, body: any) => Promise<any>;
let script: Script = async () => ({ done: true });
const agentCalls: any[] = [];
vi.mock("@/services/devinAgent", () => ({
  streamAgentSession: vi.fn(async (body: any, opts: any) => { agentCalls.push(body); return script(opts.onEvent, body); }),
}));
vi.mock("@/services/aiProviderService", () => ({ executeMultiProviderChatStream: vi.fn(async (_m: any, model: string, onDelta: (d: string) => void) => { onDelta("sohbet yanıtı"); return { text: "sohbet yanıtı", provider: "p", model, keyIndex: 0 }; }) }));
vi.mock("@/services/webSearchService", () => ({ shouldAutoWebSearch: () => false, performDuckDuckGoSearch: vi.fn(async () => []), formatSearchResultsForAI: () => "", fetchDeepPageContent: vi.fn(async () => null) }));
vi.mock("@/services/weatherService", () => ({ fetchLiveWeather: vi.fn(async () => null) }));
vi.mock("@/lib/aiTerminalBridge", () => ({ execTerminal: vi.fn(async () => ({ cmd: "", stdout: "", stderr: "", code: 0 })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signOut: vi.fn(async () => ({})) } } }));
const gen = vi.fn();
vi.mock("@/services/mediaGen", () => ({ generateImage: (o: any) => gen(o) }));

import MiniApp from "../MiniApp";
import * as store from "../store";
import { sendAgent, approveAgent } from "../agent";

beforeEach(() => {
  cleanup(); localStorage.clear(); sessionStorage.clear(); store.__reset(); agentCalls.length = 0; script = async () => ({ done: true }); gen.mockReset();
  (Element.prototype as any).scrollIntoView = vi.fn();
  delete (window as any).__miniGc;
});
const ev = (type: string, data: any = {}, extra: any = {}) => ({ type, data, ...extra });
const app = (path = "/yeni") => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/yeni/*" element={<MiniApp />} /></Routes></MemoryRouter>);

describe("ajan modu (E2B)", () => {
  it("görevi /api/agent'a geçmiş, sandbox ve bağdaştırıcı bilgisiyle gönderir; olaylar mesaja akar", async () => {
    localStorage.setItem("mini_agent_sandbox_id", "sbx-1");
    localStorage.setItem("mini_conn_youtube", "1");
    script = async (onEvent) => {
      const evs: any[] = [ev("task_start", { task: "x" })];
      onEvent([...evs]);
      evs.push(ev("terminal", { command: "mkdir proje && echo selam > proje/a.txt", output: "" }));
      onEvent([...evs]);
      evs.push(ev("response_delta", { text: "Klasörü oluşturdum." }), ev("done"));
      onEvent([...evs]);
      return { done: true };
    };
    store.setSetting("mode", "agent");
    const c = store.createChat();
    store.addMsg(c.id, { id: "u0", role: "user", text: "selam", at: 1 }); store.addMsg(c.id, { id: "a0", role: "assistant", text: "merhaba", at: 2 });
    const final = await sendAgent(c.id, "bir klasör oluştur ve dosya yaz");
    expect(final).toBe("Klasörü oluşturdum.");
    const body = agentCalls[0];
    expect(body).toMatchObject({ operation: "run", sandboxId: "sbx-1" });
    expect(body.intent).toBeUndefined(); // niyeti sunucu sınıflandırır; "merhaba" için sandbox açılmaz
    expect(body.prompt).toBe("bir klasör oluştur ve dosya yaz");
    expect(body.history.map((h: any) => h.content)).toEqual(["selam", "merhaba"]);
    expect(body.connectors).toMatchObject({ youtube: true });
    const m = store.getState().chats[0].msgs[3];
    expect(m.text).toBe("Klasörü oluşturdum.");
    expect(m.events!.some((e) => e.type === "terminal")).toBe(true);
  });
  it("sohbet kutusundaki Ajan düğmesi modu değiştirir; gönderince /api/agent hattı kullanılır, komut bloğu görünür", async () => {
    script = async (onEvent) => { onEvent([ev("task_start"), ev("terminal", { command: "ls -la", output: "toplam 0" }), ev("response_delta", { text: "Listeledim." }), ev("done")]); return { done: true }; };
    app();
    fireEvent.click(screen.getByRole("tab", { name: "Ajan" }));
    expect(store.getState().settings.mode).toBe("agent");
    fireEvent.change(screen.getByLabelText("Mesaj"), { target: { value: "dosyaları listele" } });
    fireEvent.click(screen.getByLabelText("Gönder"));
    expect(await screen.findByText("Listeledim.")).toBeInTheDocument();
    expect(agentCalls.length).toBe(1);
    expect(screen.getByText(/Bir komut çalıştırdı/)).toBeInTheDocument();
    expect(screen.getByText("ls -la")).toBeInTheDocument();
    expect(screen.getByText(/toplam 0/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Sohbet" }));
    expect(store.getState().settings.mode).toBe("chat");
  });
  it("onay gerektiren komutta Çalıştır/Atla kartı çıkar; Çalıştır aynı oturumu onaylı komutla sürdürür", async () => {
    script = async (onEvent, body) => {
      if (body.approved) { onEvent([ev("terminal", { command: "rm tmp.txt", output: "silindi" }), ev("response_delta", { text: "Bitti." }), ev("done")]); return { done: true }; }
      onEvent([ev("task_start"), ev("await_approval", { commands: [{ name: "run_command", args: { command: "rm tmp.txt" } }] })]);
      return { done: false };
    };
    store.setSetting("mode", "agent");
    const c = store.createChat();
    await sendAgent(c.id, "tmp.txt dosyasını sil");
    app(`/yeni/sohbet/${c.id}`);
    const card = await screen.findByRole("group", { name: "Komut onayı" });
    expect(within(card).getByText("rm tmp.txt")).toBeInTheDocument();
    fireEvent.click(within(card).getByText("Çalıştır"));
    expect(await screen.findByText("Bitti.")).toBeInTheDocument();
    expect(agentCalls[1].approved).toEqual([{ name: "run_command", args: { command: "rm tmp.txt" } }]);
    expect(screen.queryByRole("group", { name: "Komut onayı" })).toBeNull();
  });
  it("Atla: komut çalıştırılmaz, not düşülür", async () => {
    script = async (onEvent) => { onEvent([ev("await_approval", { commands: [{ name: "run_command", args: { command: "rm -rf x" } }] })]); return { done: false }; };
    store.setSetting("mode", "agent");
    const c = store.createChat(); await sendAgent(c.id, "sil");
    const id = store.getState().chats[0].msgs[1].id;
    await approveAgent(c.id, id, false);
    expect(agentCalls.length).toBe(1);
    const m = store.getState().chats[0].msgs[1];
    expect(m.pending).toBeUndefined();
    expect(JSON.stringify(m.events)).toContain("ATLADI");
  });
  it("site/dosya sonucu: önizleme ve indirme düğmeleri çıkar", async () => {
    script = async (onEvent) => { onEvent([ev("response_delta", { text: "Site hazır." }), ev("done")]); return { done: true, url: "https://ornek.vercel.app/x", siteHtml: "<h1>Selam</h1>", fileName: "proje.zip", fileBase64: "UEsDBA==" }; };
    store.setSetting("mode", "agent");
    const c = store.createChat(); await sendAgent(c.id, "site yap");
    app(`/yeni/sohbet/${c.id}`);
    expect(await screen.findByText("Sonucu aç")).toBeInTheDocument();
    expect(screen.getByText("proje.zip")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Siteyi önizle"));
    expect(await screen.findByTitle("site.html")).toBeInTheDocument();
  });
  it("sunucu/ağ hatasında anlaşılır hata yazar ve takılı kalmaz", async () => {
    script = async () => { throw new Error("Agent HTTP 500"); };
    store.setSetting("mode", "agent");
    const c = store.createChat();
    const out = await sendAgent(c.id, "bir şey yap");
    expect(out).toContain("Ajan hatası"); expect(out).toContain("500");
    script = async (onEvent) => { onEvent([ev("response_delta", { text: "tekrar ok" }), ev("done")]); return { done: true }; };
    expect(await sendAgent(c.id, "tekrar")).toBe("tekrar ok");
  });
  it("görsel ekleri ajana veri URL'si olarak gider", async () => {
    store.setSetting("mode", "agent");
    const c = store.createChat();
    await sendAgent(c.id, "bunu incele", [{ name: "a.png", kind: "image", data: "data:image/png;base64,AAAA", size: 1 }]);
    expect(agentCalls[0].images).toEqual(["data:image/png;base64,AAAA"]);
  });
});

describe("bağdaştırıcılar (Eklentiler)", () => {
  it("Google Workspace, YouTube ve Haritalar kartları görünür; YouTube anahtarı çalışır", () => {
    app("/yeni/eklentiler");
    expect(screen.getByText("Google Workspace")).toBeInTheDocument();
    expect(screen.getByText("Google ile bağlan")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("YouTube"));
    expect(localStorage.getItem("mini_conn_youtube")).toBe("1");
    fireEvent.click(screen.getByLabelText("YouTube"));
    expect(localStorage.getItem("mini_conn_youtube")).toBeNull();
  });
  it("bağlı Google hesabı gösterilir ve bağlantı kesilir (sunucuda iptal çağrılır)", async () => {
    localStorage.setItem("mini_conn_google", JSON.stringify({ sealed: "S", email: "ahmet@ornek.com" }));
    const f = vi.fn(async () => new Response("{}", { status: 200 })); vi.stubGlobal("fetch", f);
    app("/yeni/eklentiler");
    expect(screen.getByText(/ahmet@ornek.com/)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Bağlantıyı kes"));
    await waitFor(() => expect(localStorage.getItem("mini_conn_google")).toBeNull());
    expect(JSON.parse((f.mock.calls[0] as any)[1].body)).toMatchObject({ route: "google-revoke", sealed: "S" });
    vi.unstubAllGlobals();
  });
  it("Haritalar: konum paylaşılır, silinir, kapatılır", async () => {
    vi.stubGlobal("navigator", { ...navigator, geolocation: { getCurrentPosition: (ok: any) => ok({ coords: { latitude: 37.0612, longitude: 37.3792 } }) } });
    app("/yeni/eklentiler");
    fireEvent.click(screen.getByText("Konumu paylaş"));
    expect(await screen.findByText(/37.06, 37.38/)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Konumu sil"));
    expect(localStorage.getItem("mini_conn_maps")).toBeNull();
    fireEvent.click(screen.getByText("Kapat"));
    expect(JSON.parse(localStorage.getItem("mini_conn_maps")!)).toEqual({ off: true });
    vi.unstubAllGlobals();
  });
  it("Google'dan dönüşte kod jetona çevrilir, hesap bağlanır, bildirim ve Eklentiler sayfası açılır", async () => {
    sessionStorage.setItem("mini_gc_state", "mini-gc.abc");
    (window as any).__miniGc = "code=KOD&state=mini-gc.abc";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ sealed: "MUHUR", email: "a@b.com" }), { status: 200 })));
    app("/yeni");
    expect(await screen.findByText(/Google hesabı bağlandı: a@b.com/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("mini_conn_google")!)).toMatchObject({ sealed: "MUHUR", email: "a@b.com" });
    expect(await screen.findByText("Hesap bağlantıları")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
  it("durum eşleşmezse güvenlik hatası gösterir ve bağlamaz", async () => {
    sessionStorage.setItem("mini_gc_state", "mini-gc.abc");
    (window as any).__miniGc = "code=KOD&state=mini-gc.SAHTE";
    app("/yeni");
    expect(await screen.findByText(/Güvenlik doğrulaması başarısız/)).toBeInTheDocument();
    expect(localStorage.getItem("mini_conn_google")).toBeNull();
  });
});

describe("+ menüsü: fotoğraf, kamera, görüntü oluştur", () => {
  it("Fotoğraflar ve Kamera görsel ekler", async () => {
    app();
    const f = new File([new Uint8Array(10)], "foto.png", { type: "image/png" });
    fireEvent.change(screen.getByTestId("photo-input"), { target: { files: [f] } });
    expect(await screen.findByText("foto.png")).toBeInTheDocument();
    const g = new File([new Uint8Array(10)], "cekim.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByTestId("camera-input"), { target: { files: [g] } });
    expect(await screen.findByText("cekim.jpg")).toBeInTheDocument();
    expect(screen.getByTestId("camera-input")).toHaveAttribute("capture", "environment");
  });
  it("Görüntü oluştur: istem görsele çevrilir, sohbette gösterilir", async () => {
    gen.mockResolvedValue({ dataUrl: "data:image/jpeg;base64,/9j/AAA", prompt: "kırmızı bir elma" });
    app();
    fireEvent.click(screen.getByLabelText("Ekle"));
    fireEvent.click(screen.getByText("Görüntü oluştur"));
    fireEvent.change(screen.getByLabelText("Mesaj"), { target: { value: "bir elma çiz" } });
    fireEvent.click(screen.getByLabelText("Gönder"));
    const img = await screen.findByAltText("kırmızı bir elma");
    expect(img).toHaveAttribute("src", "data:image/jpeg;base64,/9j/AAA");
    expect(gen).toHaveBeenCalledWith(expect.objectContaining({ text: "bir elma çiz" }));
    expect(store.getState().chats[0].msgs[1].media![0].kind).toBe("image");
  });
  it("görsel üretimi başarısızsa hata metni yazılır", async () => {
    gen.mockRejectedValue(new Error("Şu an görsel üretilemedi."));
    const { generateInChat } = await import("../media");
    const c = store.createChat();
    expect(await generateInChat(c.id, "x")).toContain("görsel üretilemedi");
  });
});
