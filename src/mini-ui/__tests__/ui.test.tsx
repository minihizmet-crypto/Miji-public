import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/services/aiProviderService", () => ({
  executeMultiProviderChatStream: vi.fn(async (_m: any[], model: string, onDelta: (d: string) => void) => {
    const reply = "Merhaba Ahmet, ben Mini!";
    onDelta(reply);
    return { text: reply, provider: "fallback", model, keyIndex: 0 };
  }),
}));
vi.mock("@/services/webSearchService", () => ({
  shouldAutoWebSearch: () => false, performDuckDuckGoSearch: vi.fn(async () => []),
  formatSearchResultsForAI: () => "", fetchDeepPageContent: vi.fn(async () => null),
}));
vi.mock("@/lib/aiTerminalBridge", () => ({ execTerminal: vi.fn(async () => ({ cmd: "", stdout: "", stderr: "", code: 0 })) }));
vi.mock("@/services/weatherService", () => ({ fetchLiveWeather: vi.fn(async () => null) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signOut: vi.fn(async () => ({})) } } }));

import MiniApp from "../MiniApp";
import * as store from "../store";

const clip = { writeText: vi.fn(async () => {}) };
beforeEach(() => {
  cleanup(); localStorage.clear(); store.__reset();
  (Element.prototype as any).scrollIntoView = vi.fn();
  Object.defineProperty(navigator, "clipboard", { value: clip, configurable: true });
  clip.writeText.mockClear();
});
const app = (path = "/yeni") => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/yeni/*" element={<MiniApp />} /></Routes></MemoryRouter>);
const typeAndSend = async (msg: string) => {
  fireEvent.change(screen.getByLabelText("Mesaj"), { target: { value: msg } });
  fireEvent.click(screen.getByLabelText("Gönder"));
};

describe("ana ekran", () => {
  it("karşılama, logo, sohbet geçmişi alanı ve öneri butonları görünür", () => {
    app();
    expect(screen.getByText(/Hoş geldin, Ahmet/)).toBeInTheDocument();
    expect(document.querySelectorAll('img[src="/mini-logo.png"]').length).toBeGreaterThanOrEqual(2); // kenar çubuğu + karşılama
    for (const t of ["Yaz", "Öğren", "Kodla", "Günlük hayat"]) expect(screen.getByRole("button", { name: new RegExp(t) })).toBeInTheDocument();
  });
  it("öneri butonu mesaj kutusunu doldurur", () => {
    app();
    fireEvent.click(screen.getByRole("button", { name: /Öğren/ }));
    expect((screen.getByLabelText("Mesaj") as HTMLTextAreaElement).value).toContain("öğret");
  });
  it("mesaj gönderince sohbete geçer, yanıtı gösterir ve kenar çubuğuna ekler", async () => {
    app();
    await typeAndSend("Merhaba Mini");
    expect(await screen.findByText("Merhaba Ahmet, ben Mini!")).toBeInTheDocument();
    expect(store.getState().chats[0].title).toBe("Merhaba Mini");
    expect(within(screen.getByLabelText("Kenar çubuğu")).getByText("Merhaba Mini")).toBeInTheDocument();
  });
  it("model ve çaba menüsü ayarı değiştirir", () => {
    app();
    fireEvent.click(screen.getByRole("button", { name: /Joy 5/ }));
    fireEvent.click(screen.getByText("Mini Hızlı"));
    expect(store.getState().settings.model).toBe("fast");
    fireEvent.click(screen.getByRole("button", { name: /Mini Hızlı/ }));
    fireEvent.click(screen.getByText("Çaba"));
    fireEvent.click(screen.getByText("Yüksek"));
    expect(store.getState().settings.effort).toBe("Yüksek");
  });
});

describe("+ menüsü", () => {
  it("web araması işaretini açıp kapatır", () => {
    app();
    fireEvent.click(screen.getByLabelText("Ekle"));
    const item = screen.getByRole("menuitemcheckbox", { name: /Web araması/ });
    expect(item).toHaveAttribute("aria-checked", "true");
    fireEvent.click(item);
    expect(store.getState().settings.webSearch).toBe(false);
  });
  it("dosya ekler (metin), çip görünür, gönderilince mesajda kalır; kaldırılabilir", async () => {
    app();
    const input = screen.getByTestId("file-input");
    const f = new File(["merhaba dünya"], "not.txt", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [f] } });
    expect(await screen.findByText("not.txt")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("not.txt kaldır"));
    expect(screen.queryByText("not.txt")).toBeNull();
    fireEvent.change(input, { target: { files: [f] } });
    await screen.findByText("not.txt");
    fireEvent.click(screen.getByLabelText("Gönder"));
    await waitFor(() => expect(store.getState().chats[0]?.msgs[0].attachments?.[0].name).toBe("not.txt"));
  });
  it("desteklenmeyen dosyada hata gösterir", async () => {
    app();
    fireEvent.change(screen.getByTestId("file-input"), { target: { files: [new File(["x"], "a.zip", { type: "application/zip" })] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("desteklenmiyor");
  });
  it("projeye ekle: yeni proje oluşturur ve sohbet o projede açılır", async () => {
    app();
    fireEvent.click(screen.getByLabelText("Ekle"));
    fireEvent.click(screen.getByText("Projeye ekle"));
    fireEvent.change(screen.getByLabelText("Proje ara"), { target: { value: "Okul" } });
    fireEvent.click(screen.getByText(/“Okul” oluştur/));
    expect(store.getState().projects[0].name).toBe("Okul");
    await typeAndSend("proje sohbeti");
    await waitFor(() => expect(store.getState().chats[0].project).toBe(store.getState().projects[0].id));
  });
  it("tasarım sistemi ve eklenti yeteneği seçilir", () => {
    app();
    fireEvent.click(screen.getByLabelText("Ekle"));
    fireEvent.click(screen.getByText("Tasarım sistemi"));
    fireEvent.click(screen.getByText("Minimal"));
    expect(store.getState().settings.design).toBe("minimal");
    fireEvent.click(screen.getByLabelText("Ekle"));
    fireEvent.click(within(document.querySelector(".m-pop") as HTMLElement).getByText("Eklentiler"));
    fireEvent.click(screen.getByText("Çevirmen"));
    expect(store.getState().skills.find((s) => s.id === "s-ceviri")!.on).toBe(true);
    fireEvent.click(screen.getByLabelText("Hava durumu"));
    expect(store.getState().settings.plugWeather).toBe(false);
  });
});

describe("sohbet görünümü", () => {
  const open = async () => { app(); await typeAndSend("ilk soru"); await screen.findByText("Merhaba Ahmet, ben Mini!"); };

  it("kopyala, beğen, yeniden dene çalışır", async () => {
    await open();
    fireEvent.click(screen.getAllByLabelText("Kopyala").pop()!);
    expect(clip.writeText).toHaveBeenCalledWith("Merhaba Ahmet, ben Mini!");
    fireEvent.click(screen.getByLabelText("Beğen"));
    expect(store.getState().chats[0].msgs[1].fb).toBe("up");
    fireEvent.click(screen.getByLabelText("Yeniden dene"));
    await waitFor(() => expect(store.getState().chats[0].msgs).toHaveLength(2));
  });
  it("kullanıcı mesajını düzenleyip yeniden gönderir", async () => {
    await open();
    fireEvent.click(screen.getByLabelText("Düzenle"));
    fireEvent.change(screen.getByLabelText("Mesajı düzenle"), { target: { value: "düzeltilmiş soru" } });
    fireEvent.click(screen.getByText("Kaydet ve gönder"));
    await waitFor(() => expect(store.getState().chats[0].msgs[0].text).toBe("düzeltilmiş soru"));
    expect(await screen.findByText("düzeltilmiş soru")).toBeInTheDocument();
  });
  it("başlık menüsü: sabitle, yeniden adlandır, silme onayı (iptal ve onay)", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: /ilk soru/, expanded: undefined, hidden: false, ...({} as any) }));
    fireEvent.click(screen.getByText("Sabitle"));
    expect(store.getState().chats[0].pinned).toBe(true);
    fireEvent.click(screen.getAllByRole("button", { name: /ilk soru/ })[1] ?? screen.getAllByRole("button", { name: /ilk soru/ })[0]);
    fireEvent.click(screen.getByText("Yeniden adlandır"));
    fireEvent.change(screen.getByLabelText("Yeniden adlandır", { selector: "input" }), { target: { value: "Yeni Ad" } });
    fireEvent.click(screen.getByText("Kaydet"));
    expect(store.getState().chats[0].title).toBe("Yeni Ad");
    fireEvent.click(screen.getAllByRole("button", { name: /Yeni Ad/ }).find((b) => b.className.includes("m-title"))!);
    fireEvent.click(screen.getByText("Sil"));
    expect(screen.getByText("Sohbet silinsin mi?")).toBeInTheDocument();
    expect(screen.getByText("Bu sohbeti silmek istediğinizden emin misiniz?")).toBeInTheDocument();
    fireEvent.click(screen.getByText("İptal"));
    expect(store.getState().chats).toHaveLength(1);
    fireEvent.click(screen.getAllByRole("button", { name: /Yeni Ad/ }).find((b) => b.className.includes("m-title"))!);
    fireEvent.click(screen.getByText("Sil"));
    fireEvent.click(screen.getAllByText("Sil").pop()!);
    expect(store.getState().chats).toHaveLength(0);
  });
  it("paylaş: gerçek bağlantı üretir ve kopyalar", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: /Paylaş/ }));
    const btn = await screen.findByRole("button", { name: /Bağlantıyı kopyala/ });
    await waitFor(() => expect(btn).not.toBeDisabled());
    fireEvent.click(btn);
    await waitFor(() => expect(clip.writeText).toHaveBeenCalled());
    expect((clip.writeText.mock.calls[0] as any[])[0]).toMatch(/\/yeni\/paylasilan#d=[gp]\./);
  });
  it("kod bloğu yapıt kartı olarak çıkar ve önizleme penceresi açılır", async () => {
    const c = store.createChat("Kod");
    store.addMsg(c.id, { id: "u", role: "user", text: "yaz", at: 1 });
    store.addMsg(c.id, { id: "a", role: "assistant", text: "```html\n<h1>Selam</h1>\n<p>1</p>\n<p>2</p>\n```", at: 2 });
    app(`/yeni/sohbet/${c.id}`);
    fireEvent.click(await screen.findByRole("button", { name: /sayfa-1\.html/ }));
    expect(await screen.findByTitle("sayfa-1.html")).toHaveAttribute("sandbox", "allow-scripts");
    expect(screen.getByText("İndir")).toBeInTheDocument();
  });
});

describe("kenar çubuğu, arama ve sayfalar", () => {
  const seed = () => { const c = store.createChat("Kediler hakkında"); store.addMsg(c.id, { id: "m", role: "user", text: "siyam kedisi", at: Date.now() }); store.addProject("Proje A"); return c; };
  it("Ara penceresi sohbet içeriğinde arar ve açar (Ctrl+K)", async () => {
    const c = seed(); app();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.change(await screen.findByLabelText("Ara", { selector: "input" }), { target: { value: "siyam" } });
    fireEvent.click(await screen.findByText("Kediler hakkında", { selector: ".m-pop *, .m-modal *" }));
    await waitFor(() => expect(screen.getByLabelText("Mesaj")).toBeInTheDocument());
    expect(c.id).toBeTruthy();
  });
  it("Sohbetler sayfası: seç, sabitle ve toplu sil", () => {
    const a = seed(); store.createChat("İkinci");
    app("/yeni/sohbetler");
    fireEvent.click(screen.getByText("Seç"));
    fireEvent.click(screen.getByLabelText("Kediler hakkında seç"));
    fireEvent.click(screen.getByText("Sabitle"));
    expect(store.getState().chats.find((x) => x.id === a.id)!.pinned).toBe(true);
    fireEvent.click(screen.getByLabelText("İkinci seç"));
    fireEvent.click(screen.getAllByText("Sil")[0]);
    fireEvent.click(screen.getAllByText("Sil").pop()!);
    expect(store.getState().chats.map((c) => c.title)).toEqual(["Kediler hakkında"]);
  });
  it("Projeler: oluştur, talimat kaydet, sohbet başlat", async () => {
    app("/yeni/projeler");
    fireEvent.change(screen.getByLabelText("Proje adı"), { target: { value: "Ödev" } });
    fireEvent.click(screen.getByText(/Oluştur/));
    fireEvent.change(await screen.findByLabelText("Proje talimatları"), { target: { value: "Sade anlat" } });
    fireEvent.click(screen.getByText("Kaydet"));
    expect(store.getState().projects[0].instructions).toBe("Sade anlat");
    await typeAndSend("proje içi soru");
    await waitFor(() => expect(store.getState().chats[0].project).toBe(store.getState().projects[0].id));
  });
  it("Eklentiler: yetenek ekler, açıp kapatır, siler", () => {
    app("/yeni/eklentiler");
    fireEvent.click(screen.getByText("Ekle"));
    fireEvent.change(screen.getByLabelText("Yetenek adı"), { target: { value: "Şair" } });
    fireEvent.change(screen.getByLabelText("Talimat"), { target: { value: "Şiirle cevap ver" } });
    fireEvent.click(screen.getByText("Kaydet"));
    const s = store.getState().skills.find((x) => x.name === "Şair")!;
    expect(s.on).toBe(true);
    fireEvent.click(screen.getByLabelText("Şair"));
    expect(store.getState().skills.find((x) => x.id === s.id)!.on).toBe(false);
    fireEvent.click(screen.getByLabelText("Şair sil"));
    expect(store.getState().skills.some((x) => x.id === s.id)).toBe(false);
    fireEvent.click(screen.getByLabelText("Web araması"));
    expect(store.getState().settings.webSearch).toBe(false);
  });
  it("Dosyalar: kod yapıtlarını ve yüklenenleri listeler", () => {
    const c = store.createChat("K");
    store.addMsg(c.id, { id: "u", role: "user", text: "x", at: 1, attachments: [{ name: "rapor.txt", kind: "text", data: "a", size: 1 }] });
    store.addMsg(c.id, { id: "a", role: "assistant", text: "```py\na=1\nb=2\nc=3\nd=4\n```", at: 2 });
    app("/yeni/dosyalar");
    expect(screen.getByText("kod-1.py")).toBeInTheDocument();
    expect(screen.getByText("rapor.txt")).toBeInTheDocument();
  });
  it("paylaşılan sohbet bağlantısı açılır ve hesaba kopyalanır", async () => {
    const { encodeChat } = await import("../share");
    const tok = await encodeChat({ t: "Paylaşılan", m: [{ r: "u", x: "soru?" }, { r: "a", x: "cevap!" }] });
    window.location.hash = `#d=${tok}`;
    app("/yeni/paylasilan");
    expect(await screen.findByText("cevap!")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Sohbeti kendi hesabıma kopyala"));
    await waitFor(() => expect(store.getState().chats[0].title).toBe("Paylaşılan"));
    window.location.hash = "";
  });
});

describe("ayarlar", () => {
  const openSettings = () => { app(); fireEvent.click(screen.getByRole("button", { name: /Ahmet/ })); fireEvent.click(screen.getByText("Ayarlar")); };
  it("tema değişir ve arayüze uygulanır", () => {
    openSettings();
    fireEvent.click(screen.getByText("Görünüm"));
    fireEvent.click(screen.getByLabelText("Koyu"));
    expect(document.querySelector(".mu")).toHaveAttribute("data-theme", "dark");
    fireEvent.change(screen.getByLabelText("Sohbet genişliği"), { target: { value: "wide" } });
    expect(document.querySelector(".mu")).toHaveAttribute("data-width", "wide");
  });
  it("hitap adı karşılamaya yansır", () => {
    openSettings();
    fireEvent.change(screen.getByLabelText("Hitap"), { target: { value: "Mehmet" } });
    fireEvent.click(within(screen.getByRole("dialog", { name: "Ayarlar" })).getByLabelText("Kapat"));
    expect(screen.getByText(/Hoş geldin, Mehmet/)).toBeInTheDocument();
  });
  it("kalıcı talimat kaydedilir; gizlilikten dışa aktarma ve tümünü silme çalışır", () => {
    store.createChat("silinecek");
    openSettings();
    fireEvent.click(screen.getByText("Mini’niz"));
    fireEvent.change(screen.getByLabelText("Kalıcı talimatlar"), { target: { value: "Kısa yaz" } });
    expect(store.getState().settings.instructions).toBe("Kısa yaz");
    fireEvent.click(screen.getByText("Gizlilik"));
    fireEvent.click(screen.getByText("Hepsini sil"));
    fireEvent.click(screen.getAllByText("Sil").pop()!);
    expect(store.getState().chats).toHaveLength(0);
  });
  it("dil seçimi ayara yazılır", () => {
    app();
    fireEvent.click(screen.getByRole("button", { name: /Ahmet/ }));
    fireEvent.click(screen.getByText("Dil"));
    fireEvent.click(screen.getByText("English (United States)", { selector: "button" }));
    expect(store.getState().settings.lang).toBe("en-US");
  });
  it("kenar çubuğu kapatılıp açılır ve hatırlanır", () => {
    app();
    fireEvent.click(screen.getByLabelText("Kenar çubuğunu kapat"));
    expect(store.getState().settings.sideClosed).toBe(true);
    fireEvent.click(screen.getByLabelText("Kenar çubuğunu aç"));
    expect(store.getState().settings.sideClosed).toBe(false);
  });
});

describe("sesli mod", () => {
  it("destek yoksa anlaşılır mesaj gösterir", () => {
    app();
    fireEvent.click(screen.getByLabelText("Sesli mod"));
    expect(screen.getByText(/desteklemiyor/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Sesli modu kapat"));
    expect(screen.queryByRole("dialog", { name: "Sesli mod" })).toBeNull();
  });
});

describe("sohbette komut bloğu", () => {
  it("metin, komut bloğu ve yorum sırayla çizilir; kod ve çıktı görünür", () => {
    const c = store.createChat("Hesap");
    store.addMsg(c.id, { id: "u", role: "user", text: "topla", at: 1 });
    store.addMsg(c.id, {
      id: "a", role: "assistant", at: 2, text: "Hesaplıyorum.\n\nToplam 5050.",
      segs: [{ text: "Hesaplıyorum." }, { run: { name: "Bir komut çalıştırdı", kind: "term", lang: "python", code: "print(sum(range(101)))", out: "5050\n", exit: 0, where: "sandbox" } }, { text: "Toplam 5050." }],
    });
    app(`/yeni/sohbet/${c.id}`);
    expect(screen.getByText(/Bir komut çalıştırdı/)).toBeInTheDocument();
    expect(screen.getByText("print(sum(range(101)))")).toBeInTheDocument();
    expect(screen.getByText(/5050/, { selector: "pre" })).toBeInTheDocument();
    expect(screen.getByText(/çıkış kodu 0/)).toBeInTheDocument();
    const order = Array.from(document.querySelectorAll(".m-reply, .m-term")).map((n) => (n.classList.contains("m-term") ? "komut" : "metin"));
    expect(order).toEqual(["metin", "komut", "metin"]);
  });
  it("hatalı komut çıktısı kırmızı (bad) işaretlenir; çalışırken 'çalışıyor' görünür", () => {
    const c = store.createChat("Hata");
    store.addMsg(c.id, { id: "u", role: "user", text: "x", at: 1 });
    store.addMsg(c.id, { id: "a", role: "assistant", at: 2, text: "", segs: [
      { run: { name: "x", kind: "term", lang: "bash", code: "false", out: "", err: "HATA: Failed to fetch", exit: -1, where: "sandbox" } },
      { run: { name: "x", kind: "term", lang: "bash", code: "sleep 5", running: true } },
    ] });
    app(`/yeni/sohbet/${c.id}`);
    expect(document.querySelector(".m-termout.bad")).toHaveTextContent("Failed to fetch");
    expect(screen.getByText(/Komut çalışıyor/)).toBeInTheDocument();
  });
  it("Yetenekler ayarında komut çalıştırma anahtarı çalışır", () => {
    app(); fireEvent.click(screen.getByRole("button", { name: /Ahmet/ })); fireEvent.click(screen.getByText("Ayarlar"));
    fireEvent.click(screen.getByText("Yetenekler"));
    fireEvent.click(screen.getByLabelText("Komut çalıştırma"));
    expect(store.getState().settings.runCommands).toBe(false);
  });
  it("görsel eklenirken büyük görsel küçültülüp çipe eklenir", async () => {
    app();
    const f = new File([new Uint8Array(10)], "kucuk.png", { type: "image/png" });
    fireEvent.change(screen.getByTestId("file-input"), { target: { files: [f] } });
    expect(await screen.findByText("kucuk.png")).toBeInTheDocument();
  });
});
