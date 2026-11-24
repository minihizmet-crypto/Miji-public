import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

vi.mock("@/services/devinAgent", () => ({ streamAgentSession: vi.fn(async () => ({ done: true })) }));
vi.mock("@/services/aiProviderService", () => ({ executeMultiProviderChatStream: vi.fn(async () => ({ text: "x", provider: "p", model: "joy", keyIndex: 0 })) }));
vi.mock("@/services/webSearchService", () => ({ shouldAutoWebSearch: () => false, performDuckDuckGoSearch: vi.fn(async () => []), formatSearchResultsForAI: () => "", fetchDeepPageContent: vi.fn(async () => null) }));
vi.mock("@/services/weatherService", () => ({ fetchLiveWeather: vi.fn(async () => null) }));
vi.mock("@/lib/aiTerminalBridge", () => ({ execTerminal: vi.fn(async () => ({ cmd: "", stdout: "", stderr: "", code: 0 })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signOut: vi.fn(async () => ({})) } } }));
vi.mock("@/services/mediaGen", () => ({ generateImage: vi.fn() }));

import MiniApp from "../MiniApp";
import * as store from "../store";
import * as busy from "../busy";

const app = (path = "/yeni") => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/yeni/*" element={<MiniApp />} /></Routes></MemoryRouter>);
beforeEach(() => { cleanup(); localStorage.clear(); store.__reset(); busy.stopStreaming(); (Element.prototype as any).scrollIntoView = vi.fn(); });
afterEach(() => vi.useRealTimers());

describe("CSS: sınıf renkleri genel buton kuralıyla ezilmez", () => {
  const css = readFileSync(resolve(__dirname, "../mini-ui.css"), "utf8");
  it("genel buton sıfırlaması :where() ile sıfır özgüllükte", () => {
    expect(css).toContain(":where(.mu) button{");
    expect(css).not.toMatch(/(^|\n|\})\s*\.mu button\s*\{/);
  });
  it("m-dark yazısı zeminden farklı renkte (zemin=--text, yazı=--bg)", () => {
    expect(css).toMatch(/\.m-dark\{[^}]*background:var\(--text\)[^}]*color:var\(--bg\)/);
    expect(css).toMatch(/\.m-send\{[^}]*background:var\(--accent\)[^}]*color:#fff/);
  });
  it("mobilde + ve model menüleri alt sayfa, iç menüler satır içi; Durdur yalnız ikon", () => {
    expect(css).toMatch(/\.m-pop\.m-sheet\{position:fixed!important/);
    expect(css).toMatch(/\.m-pop \.m-pop\{position:static!important/);
    expect(css).toMatch(/\.m-send\.stop \.m-stop-lab\{display:none\}/);
  });
});

describe("mesaj kutusu", () => {
  it("model menüsü ve + menüsü m-sheet sınıfıyla açılır", () => {
    app();
    fireEvent.click(screen.getByRole("button", { name: /Joy 5/ }));
    expect(document.querySelector(".m-pop.m-sheet")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByLabelText("Ekle"));
    expect(document.querySelector(".m-pop.m-sheet")).toBeTruthy();
  });
  it("akış sürerken Durdur düğmesi erişilebilir adla görünür ve akışı durdurur", () => {
    const c = store.createChat();
    store.addMsg(c.id, { id: "u", role: "user", text: "x", at: 1 });
    store.addMsg(c.id, { id: "a", role: "assistant", text: "", at: 2, status: "Düşünüyor…" });
    act(() => { busy.begin(c.id); });
    app(`/yeni/sohbet/${c.id}`);
    const stop = screen.getByRole("button", { name: "Durdur" });
    fireEvent.click(stop);
    expect(busy.isBusy()).toBe(false);
  });
});

describe("paylaşım", () => {
  it("boş sohbette uyarı verir ve bağlantı düğmesi kapalıdır", async () => {
    const c = store.createChat();
    app(`/yeni/sohbet/${c.id}`);
    fireEvent.click(screen.getByRole("button", { name: /Paylaş/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("paylaşılacak bir şey yok");
    expect(screen.getByRole("button", { name: /Bağlantıyı kopyala/ })).toBeDisabled();
  });
  it("mesajı olan sohbette düğme açılır", async () => {
    const c = store.createChat();
    store.addMsg(c.id, { id: "u", role: "user", text: "merhaba", at: 1 });
    app(`/yeni/sohbet/${c.id}`);
    fireEvent.click(screen.getByRole("button", { name: /Paylaş/ }));
    const btn = await screen.findByRole("button", { name: /Bağlantıyı kopyala/ });
    await vi.waitFor(() => expect(btn).not.toBeDisabled());
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("mesajsız paylaşılan bağlantı 'mesaj yok' notu gösterir, kopyalama kapalı", async () => {
    const { encodeChat } = await import("../share");
    window.location.hash = `#d=${await encodeChat({ t: "Boş", m: [] })}`;
    app("/yeni/paylasilan");
    expect(await screen.findByText("Bu sohbette mesaj yok.")).toBeInTheDocument();
    expect(screen.getByText("Sohbeti kendi hesabıma kopyala")).toBeDisabled();
    window.location.hash = "";
  });
});

describe("ajan: yavaş başlangıç ipucu", () => {
  it("12 sn içinde adım/mesaj gelmezse sandbox hazırlanıyor ipucu çıkar", () => {
    vi.useFakeTimers();
    const c = store.createChat();
    store.addMsg(c.id, { id: "u", role: "user", text: "merhaba", at: 1 });
    store.addMsg(c.id, { id: "a", role: "assistant", text: "", at: 2, events: [], status: "Ajan başlıyor…" });
    act(() => { busy.begin(c.id); });
    app(`/yeni/sohbet/${c.id}`);
    expect(screen.queryByText(/Sandbox hazırlanıyor/)).toBeNull();
    act(() => { vi.advanceTimersByTime(12_500); });
    expect(screen.getByText(/Sandbox hazırlanıyor/)).toBeInTheDocument();
  });
});
