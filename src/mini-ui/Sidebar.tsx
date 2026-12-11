import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, CircleHelp, Code, Globe, Layers, ListFilter, LogOut, MonitorSmartphone, MoreHorizontal, PanelLeft, Plug, Plus, Search, Settings, Folder, ChevronRight, Sparkles } from "lucide-react";
import { LOGO, Pop } from "./ui";
import { useStore, type Chat } from "./store";
import { useMini } from "./ctx";
import { ChatMenu } from "./ChatMenu";

export default function Sidebar({ open, closed, onClose, onShare, onLogout }: { open: boolean; closed: boolean; onClose: () => void; onShare: (c: Chat) => void; onLogout: () => void }) {
  const { chats } = useStore();
  const { openSearch, openSettings, openLang, toggleSide, user } = useMini();
  const loc = useLocation();
  const nav = useNavigate();
  const [menu, setMenu] = useState<string | null>(null);
  const [user$, setUser$] = useState(false);
  const [more, setMore] = useState(false);
  const [recentOpen, setRecentOpen] = useState(true);
  const [pinOpen, setPinOpen] = useState(true);

  const go = (p: string) => { nav(p); onClose(); };
  const sorted = [...chats].sort((a, b) => b.updated - a.updated);
  const pinned = sorted.filter((c) => c.pinned);
  const recent = sorted.filter((c) => !c.pinned).slice(0, 6);
  const is = (p: string) => loc.pathname === p;

  const row = (c: Chat) => (
    <div key={c.id} className={`m-chat ${loc.pathname === `/yeni/sohbet/${c.id}` ? "on" : ""}`} style={{ position: "relative" }}>
      <i className="dot" />
      <Link to={`/yeni/sohbet/${c.id}`} onClick={onClose} style={{ display: "contents", color: "inherit", textDecoration: "none" }}><span>{c.title}</span></Link>
      <button className="m-btn-ic more" aria-label="Sohbet seçenekleri" onClick={() => setMenu(menu === c.id ? null : c.id)}><MoreHorizontal className="m-ic" /></button>
      {menu === c.id && <ChatMenu chat={c} onClose={() => setMenu(null)} onShare={() => onShare(c)} onDeleted={() => { if (loc.pathname.endsWith(c.id)) nav("/yeni"); }} style={{ left: 120, top: 30 }} />}
    </div>
  );

  return (
    <aside className={`m-side ${closed ? "closed" : ""} ${open ? "open" : ""}`} aria-label="Kenar çubuğu">
      <div className="m-brand">
        <img src={LOGO} alt="" /><b>Mini AI</b>
        <button className="m-btn-ic" aria-label="Kenar çubuğunu kapat" onClick={() => { toggleSide(); onClose(); }}><PanelLeft className="m-ic" /></button>
      </div>
      <button className={`m-nav ${is("/yeni") ? "on" : ""}`} onClick={() => go("/yeni")}><Plus className="m-ic" />Yeni</button>
      <button className="m-nav" onClick={() => { openSearch(); onClose(); }}><Search className="m-ic" />Ara</button>
      <button className={`m-nav ${loc.pathname.startsWith("/yeni/projeler") ? "on" : ""}`} onClick={() => go("/yeni/projeler")}><Folder className="m-ic" />Projeler</button>
      <button className={`m-nav ${loc.pathname.startsWith("/yeni/dosyalar") ? "on" : ""}`} onClick={() => go("/yeni/dosyalar")}><Layers className="m-ic" />Dosyalar</button>
      <button className="m-nav" onClick={() => go("/agent")}><Code className="m-ic" />Kod<span className="m-pill">Ajan</span></button>
      <button className={`m-nav ${is("/yeni/eklentiler") ? "on" : ""}`} onClick={() => go("/yeni/eklentiler")}><Plug className="m-ic" />Eklentiler</button>

      <div className="m-list">
        {pinned.length > 0 && (
          <>
            <div className="m-sec" onClick={() => setPinOpen(!pinOpen)} style={{ cursor: "pointer" }}>Sabitlenmiş <ChevronDown className="m-ic" style={{ width: 12, height: 12 }} /></div>
            {pinOpen && pinned.map(row)}
          </>
        )}
        <div className="m-sec" style={{ cursor: "pointer" }} onClick={() => setRecentOpen(!recentOpen)}>
          Sohbetler ve görevler <ChevronDown className="m-ic" style={{ width: 12, height: 12 }} />
          <button className="m-btn-ic" aria-label="Filtrele" onClick={(e) => { e.stopPropagation(); go("/yeni/sohbetler"); }}><ListFilter className="m-ic" /></button>
        </div>
        {recentOpen && recent.map(row)}
        {chats.length === 0 && <div className="m-note">Henüz sohbet yok</div>}
        {chats.length > 0 && <button className="m-all" onClick={() => go("/yeni/sohbetler")}>Tümünü görüntüle</button>}
      </div>

      <div className="m-me">
        <button className="m-user" onClick={() => setUser$(!user$)} aria-haspopup="menu">
          <span className="m-av">{user.avatar ? <img src={user.avatar} alt="" /> : (user.name || "A").slice(0, 1).toUpperCase()}</span>
          <span style={{ fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><b style={{ fontWeight: 500 }}>{user.name}</b> · Ücretsiz <ChevronDown className="m-ic" style={{ width: 11, height: 11, verticalAlign: "-1px" }} /></span>
        </button>
        <button className="m-btn-ic" aria-label="Uygulamaları ve uzantıları edin" onClick={() => go("/yeni/indir")}><MonitorSmartphone className="m-ic" /></button>
        {user$ && (
          <Pop onClose={() => { setUser$(false); setMore(false); }} style={{ left: 0, bottom: 52, width: 232 }}>
            {user.email && <div className="m-note">{user.email}</div>}
            <button className="m-mi" onClick={() => { setUser$(false); openSettings("hesap"); onClose(); }}><Settings className="m-ic" />Ayarlar</button>
            <button className="m-mi" onClick={() => { setUser$(false); openLang(); onClose(); }}><Globe className="m-ic" />Dil</button>
            <button className="m-mi" onClick={() => { setUser$(false); go("/hakkinda"); }}><CircleHelp className="m-ic" />Yardım al</button>
            <div style={{ position: "relative" }}>
              <button className="m-mi" onClick={() => setMore(!more)}><CircleHelp className="m-ic" style={{ opacity: 0 }} />Daha fazla bilgi edin<ChevronRight className="m-ic chev" /></button>
              {more && (
                <div className="m-pop" style={{ left: "102%", top: 0, width: 190 }}>
                  <button className="m-mi" onClick={() => { setUser$(false); go("/hakkinda"); }}>Hakkında</button>
                  <button className="m-mi" onClick={() => { setUser$(false); go("/api-docs"); }}>API belgeleri</button>
                </div>
              )}
            </div>
            <div className="m-hr" />
            <button className="m-mi" onClick={() => { setUser$(false); openSettings("krediler"); onClose(); }}><Sparkles className="m-ic" />Günlük krediler</button>
            <button className="m-mi" onClick={() => { setUser$(false); go("/yeni/indir"); }}>Uygulamaları ve uzantıları edin</button>
            <div className="m-hr" />
            <button className="m-mi" onClick={() => { setUser$(false); onLogout(); }}><LogOut className="m-ic" />Oturumu kapat</button>
          </Pop>
        )}
      </div>
    </aside>
  );
}
