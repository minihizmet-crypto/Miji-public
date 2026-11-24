import { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Menu, PanelLeft, Plus, Search } from "lucide-react";
import "./mini-ui.css";
import Sidebar from "./Sidebar";
import Home from "./Home";
import ChatView from "./ChatView";
import { ShareDialog } from "./Share";
import VoiceMode from "./VoiceMode";
import { Chats, Downloads, Files, Login, Plugins, ProjectDetail, Projects, Shared } from "./Pages";
import { LanguageModal, SearchModal, SettingsModal } from "./Modals";
import { MiniCtx, useMini } from "./ctx";
import { finishGoogleAuth } from "@/lib/connectors";
import { createChat, setSetting, useStore, type Chat } from "./store";

function readUser() {
  try {
    const g = JSON.parse(localStorage.getItem("mini_ai_google_user") || "null");
    if (g) return { name: (g.name || g.given_name || g.email || "Ahmet").split(" ")[0], email: g.email || "", avatar: g.picture || g.avatar };
  } catch {}
  return { name: localStorage.getItem("mini_ai_user_name") || "Ahmet", email: "", avatar: undefined as string | undefined };
}

export default function MiniApp() {
  const { settings } = useStore();
  const loc = useLocation();
  const nav = useNavigate();
  const closed = settings.sideClosed;
  const setClosed = (f: boolean | ((c: boolean) => boolean)) => setSetting("sideClosed", typeof f === "function" ? f(settings.sideClosed) : f);
  const [voice, setVoice] = useState<null | { chat: string | null }>(null);
  const [drawer, setDrawer] = useState(false);
  const [modal, setModal] = useState<null | { k: "search" } | { k: "lang" } | { k: "settings"; tab?: string } | { k: "share"; chat: Chat }>(null);
  const [sysDark, setSysDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const f = (e: MediaQueryListEvent) => setSysDark(e.matches);
    mq?.addEventListener?.("change", f);
    return () => mq?.removeEventListener?.("change", f);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setModal({ k: "search" }); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const [notice, setNotice] = useState("");
  useEffect(() => { document.title = "Mini AI"; }, []);
  // Google'dan dönüş (?code&state index.html'de yakalanır) burada tamamlanır.
  useEffect(() => {
    finishGoogleAuth().then((r) => {
      if (!r) return;
      setNotice(r.ok ? `Google hesabı bağlandı${r.email ? `: ${r.email}` : ""}` : r.error || "Bağlantı kurulamadı.");
      nav("/yeni/eklentiler", { replace: true });
      setTimeout(() => setNotice(""), 7000);
    }).catch(() => {});
  }, []); // eslint-disable-line
  useEffect(() => {
    const f = (e: Event) => setVoice({ chat: (e as CustomEvent).detail ?? null });
    window.addEventListener("mini-voice", f);
    return () => window.removeEventListener("mini-voice", f);
  }, []);

  const base = useMemo(readUser, [loc.pathname]);
  const user = useMemo(() => ({ ...base, name: (settings.nickname || settings.fullName || base.name).split(" ")[0], avatar: settings.avatar || base.avatar }), [base, settings.nickname, settings.fullName, settings.avatar]);
  const theme = settings.theme === "system" ? (sysDark ? "dark" : "light") : settings.theme;
  const ctx = useMemo(() => ({
    openSearch: () => setModal({ k: "search" }),
    openSettings: (tab?: string) => setModal({ k: "settings", tab }),
    openLang: () => setModal({ k: "lang" }),
    toggleSide: () => setClosed((c) => !c),
    user,
  }), [user]);

  const login = loc.pathname.startsWith("/yeni/giris") || loc.pathname.startsWith("/yeni/paylasilan");
  const logout = () => { localStorage.removeItem("mini_ai_google_user"); localStorage.removeItem("mini_ai_guest_mode"); nav("/yeni/giris"); };

  return (
    <MiniCtx.Provider value={ctx}>
      <div className="mu" data-theme={theme} data-ui={settings.uiFont} data-reply={settings.replyFont} data-width={settings.width} data-motion={settings.motion} data-contrast={settings.contrast} data-side={closed ? "closed" : "open"}>
        {!login && <Sidebar open={drawer} closed={closed} onClose={() => setDrawer(false)} onShare={(c) => setModal({ k: "share", chat: c })} onLogout={logout} />}
        <main className="m-main">
          {!login && (
            <div style={{ position: "absolute", top: 8, left: 10, zIndex: 5, display: "flex", gap: 2 }}>
              <button className="m-btn-ic m-menu-btn" aria-label="Menü" onClick={() => setDrawer(true)}><Menu className="m-ic" /></button>
              {closed && <><button className="m-btn-ic m-desk-only" aria-label="Kenar çubuğunu aç" onClick={() => setClosed(false)}><PanelLeft className="m-ic" /></button><button className="m-btn-ic m-desk-only" aria-label="Yeni" onClick={() => nav("/yeni")}><Plus className="m-ic" /></button><button className="m-btn-ic m-desk-only" aria-label="Ara" onClick={() => setModal({ k: "search" })}><Search className="m-ic" /></button></>}
            </div>
          )}
          <Routes>
            <Route index element={<><HomeTop /><Home /></>} />
            <Route path="sohbet/:id" element={<ChatView />} />
            <Route path="sohbetler" element={<Chats />} />
            <Route path="projeler" element={<Projects />} />
            <Route path="proje/:id" element={<ProjectDetail />} />
            <Route path="paylasilan" element={<Shared />} />
            <Route path="dosyalar" element={<Files />} />
            <Route path="eklentiler" element={<Plugins />} />
            <Route path="indir" element={<Downloads />} />
            <Route path="giris" element={<Login />} />
            <Route path="*" element={<Navigate to="/yeni" replace />} />
          </Routes>
        </main>
        {notice && <div className="m-toast" role="status">{notice}</div>}
        {drawer && <div style={{ position: "absolute", inset: 0, zIndex: 60, background: "var(--ov)" }} onClick={() => setDrawer(false)} />}
        {modal?.k === "search" && <SearchModal onClose={() => setModal(null)} />}
        {modal?.k === "lang" && <LanguageModal onClose={() => setModal(null)} />}
        {modal?.k === "settings" && <SettingsModal tab={modal.tab} onClose={() => setModal(null)} />}
        {modal?.k === "share" && <ShareDialog chatId={modal.chat.id} onClose={() => setModal(null)} />}
        {voice && <VoiceMode ensureChat={() => { if (voice.chat) return voice.chat; const c = createChat(); setVoice({ chat: c.id }); nav(`/yeni/sohbet/${c.id}`); return c.id; }} onClose={() => setVoice(null)} />}
      </div>
    </MiniCtx.Provider>
  );
}

function HomeTop() {
  const { settings } = useStore();
  const { openSettings } = useMini();
  if (settings.planHidden) return <div className="m-top" />;
  return <div className="m-top" style={{ justifyContent: "center" }}><div className="m-plan">Ücretsiz plan · <button onClick={() => openSettings("faturalandirma")}>Yükselt</button><button className="x" aria-label="Kapat" onClick={() => setSetting("planHidden", true)} style={{ border: 0, background: "none" }}>×</button></div></div>;
}
