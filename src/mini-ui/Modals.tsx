import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Briefcase, Code, CreditCard, Copy, Heart, MessageCircle, Monitor, Moon, Palette, Plug, Search, Shield, Sun, User, Layers, ConciergeBell } from "lucide-react";
import { Modal } from "./ui";
import { ago, setSetting, useStore, type Settings } from "./store";
import { useMini } from "./ctx";

const Row = ({ title, desc, children }: { title: string; desc?: string; children?: React.ReactNode }) => (
  <div className="m-set-row"><div style={{ flex: 1, minWidth: 0 }}>{title}{desc && <small>{desc}</small>}</div>{children}</div>
);
const Sw = ({ k }: { k: keyof Settings }) => {
  const { settings } = useStore();
  const on = !!settings[k];
  return <button className={`m-sw ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={String(k)} onClick={() => setSetting(k, !on as any)} />;
};
const Sel = <K extends keyof Settings>({ k, opts }: { k: K; opts: [string, string][] }) => {
  const { settings } = useStore();
  return <select aria-label={String(k)} value={String(settings[k])} onChange={(e) => setSetting(k, e.target.value as any)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
};

const TABS: [string, string, any][] = [
  ["hesap", "Hesap", User], ["faturalandirma", "Faturalandırma", CreditCard], ["|", "", null],
  ["gorunum", "Görünüm", Palette], ["mini", "Mini’niz", ConciergeBell], ["yetenekler", "Yetenekler", Briefcase], ["bildirimler", "Bildirimler", Bell], ["gizlilik", "Gizlilik", Shield], ["esneklik", "Esenlik", Heart], ["|", "", null],
  ["eklentiler", "Eklentiler", Plug], ["code", "Code", Code],
];

export function SettingsModal({ tab: first, onClose }: { tab?: string; onClose: () => void }) {
  const { settings } = useStore();
  const { user } = useMini();
  const [tab, setTab] = useState(first || "hesap");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const device = useMemo(() => { const u = navigator.userAgent; const b = /Edg\//.test(u) ? "Edge" : /Chrome\//.test(u) ? "Chrome" : /Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "Tarayıcı"; const o = /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac/.test(u) ? "macOS" : /Linux/.test(u) ? "Linux" : "—"; return `${b} (${o})`; }, []);
  const started = useMemo(() => Date.now(), []);

  return (
    <Modal title="Ayarlar" onClose={onClose} width={760}>
      <div className="m-set" style={{ height: "min(560px,72dvh)" }}>
        <nav className="m-sl" aria-label="Ayar bölümleri">
          <div style={{ position: "relative", marginBottom: 10 }}><input className="m-input" placeholder="Ara" aria-label="Ayarlarda ara" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {TABS.filter((t) => t[0] === "|" || t[1].toLowerCase().includes(q.toLowerCase())).map((t, i) => t[0] === "|" ? <div key={i} className="m-hr" /> : (
            <button key={t[0]} className={`m-nav ${tab === t[0] ? "on" : ""}`} onClick={() => setTab(t[0])}>{t[2] && (() => { const I = t[2]; return <I className="m-ic" />; })()}{t[1]}</button>
          ))}
        </nav>
        <div className="m-sr">
          {tab === "hesap" && <>
            <h3>Profil</h3>
            <Row title="Profil fotoğrafı" desc="PNG, JPEG veya WebP, en fazla 10 MB."><span className="m-av" style={{ width: 36, height: 36 }}>{(user.name || "A").slice(0, 1).toUpperCase()}</span></Row>
            <Row title="Ad soyad"><input className="m-input" style={{ width: 200 }} aria-label="Ad soyad" value={settings.fullName} placeholder={user.name} onChange={(e) => setSetting("fullName", e.target.value)} /></Row>
            <Row title="Mini size nasıl hitap etsin?"><input className="m-input" style={{ width: 200 }} aria-label="Hitap" value={settings.nickname} placeholder={user.name} onChange={(e) => setSetting("nickname", e.target.value)} /></Row>
            <Row title="İşinizi en iyi hangisi tanımlıyor?"><select aria-label="Meslek"><option>Seç</option><option>Yazılım geliştirici</option><option>Öğrenci</option><option>Tasarımcı</option><option>Girişimci</option><option>Diğer</option></select></Row>
            <Row title="Kuruluş kimliği"><span style={{ fontSize: 11.5, display: "inline-flex", gap: 6, alignItems: "center" }}>{settings.orgId}<button className="m-btn-ic" style={{ width: 24, height: 24 }} aria-label="Kopyala" onClick={() => { navigator.clipboard?.writeText(settings.orgId); setCopied(true); setTimeout(() => setCopied(false), 1200); }}><Copy className="m-ic" style={{ width: 13, height: 13 }} /></button>{copied && "✓"}</span></Row>
            <div style={{ display: "flex", alignItems: "center", margin: "26px 0 8px" }}><h3 style={{ margin: 0, flex: 1 }}>Oturum açtığınız yerler</h3><button className="m-light" onClick={() => { localStorage.removeItem("mini_ai_google_user"); location.href = "/yeni/giris"; }}>Tüm cihazlarda oturumu kapat</button></div>
            <table className="m-t"><thead><tr><th>Cihaz</th><th>Oturum açma zamanı</th><th>Son etkinlik</th></tr></thead><tbody>
              <tr><td>{device} <span className="m-pill">Mevcut</span></td><td>{new Date(started).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td><td>{ago(Date.now())}</td></tr></tbody></table>
            <h3 style={{ margin: "26px 0 4px" }}>Güvenilir cihazlar</h3><div className="m-note" style={{ padding: 0 }}>Güvenilir cihaz yok.</div>
          </>}
          {tab === "gorunum" && <>
            <h3>Genel</h3>
            <Row title="Tema"><div className="m-th">{([["system", Monitor, "Sistem"], ["light", Sun, "Açık"], ["dark", Moon, "Koyu"]] as const).map(([v, I, l]) => <button key={v} aria-label={l} title={l} className={settings.theme === v ? "on" : ""} onClick={() => setSetting("theme", v)}><I className="m-ic" /></button>)}</div></Row>
            <Row title="Arayüz yazı tipi"><Sel k="uiFont" opts={[["default", "Varsayılan · Inter"], ["system", "Sistem yazı tipi"]]} /></Row>
            <Row title="Yanıt yazı tipi"><Sel k="replyFont" opts={[["serif", "Serif"], ["sans", "Sans"]]} /></Row>
            <Row title="Sohbet dökümü genişliği"><Sel k="width" opts={[["narrow", "Dar"], ["wide", "Geniş"]]} /></Row>
            <h3 style={{ margin: "24px 0 4px" }}>Erişilebilirlik</h3>
            <Row title="Hareket" desc="Uygulamadaki hareketi azaltın veya sistem ayarınızı takip edin."><Sel k="motion" opts={[["system", "Sistem"], ["reduce", "Azalt"]]} /></Row>
            <Row title="Kontrast" desc="Metin ve arayüzde renk kontrastını artırın."><Sel k="contrast" opts={[["system", "Sistem"], ["high", "Yüksek"]]} /></Row>
            <Row title="Dinamik sohbetler" desc="Uzun sohbetlerdeki mesajları dinamik olarak yükler ve bellekten kaldırır. Performansı artırır."><Sw k="dynamic" /></Row>
          </>}
          {tab === "yetenekler" && <>
            <h3>Yetenekler</h3>
            <Row title="Yapıtlar" desc="Kodları, belgeleri ve tasarımları sohbetinizin yanında kendi pencerelerinde açmasına izin verin."><Sw k="artifacts" /></Row>
            <Row title="Sohbette grafikler ve diyagramlar" desc="Etkileşimli grafikleri ve diyagramları doğrudan sohbetinizin içinde çizmesine izin verin."><Sw k="charts" /></Row>
            <Row title="Dosya oluşturma ve düzenleme" desc="Belgeler, e-tablolar, sunumlar ve veri raporları oluşturmasına izin verin."><Sw k="files" /></Row>
            <Row title="Dosya oluştururken interneti kullan" desc="Paket yöneticilerine erişmesine izin verin. Bu durum güvenlik riskleri taşıdığından sohbetleri yakından izleyin."><Sw k="internet" /></Row>
            <h3 style={{ margin: "24px 0 4px" }}>Ses</h3>
            <Row title="Konuşma dili"><Sel k="lang" opts={[["tr", "Türkçe"], ["en-US", "English"], ["de-DE", "Deutsch"], ["fr-FR", "Français"]]} /></Row>
          </>}
          {!["hesap", "gorunum", "yetenekler"].includes(tab) && <><h3>{TABS.find((t) => t[0] === tab)?.[1]}</h3><div className="m-note" style={{ padding: 0 }}>Bu bölüm yakında.</div></>}
        </div>
      </div>
    </Modal>
  );
}

export function SearchModal({ onClose }: { onClose: () => void }) {
  const { chats } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("Tümü");
  const [hl, setHl] = useState(0);
  const items = [...chats].sort((a, b) => b.updated - a.updated).filter((c) => c.title.toLowerCase().includes(q.toLowerCase()) || c.msgs.some((m) => m.text.toLowerCase().includes(q.toLowerCase()) && q.length > 1)).slice(0, 8);
  const show = tab === "Tümü" || tab === "Sohbetler" ? items : [];
  useEffect(() => setHl(0), [q, tab]);
  const open = (id: string) => { nav(`/yeni/sohbet/${id}`); onClose(); };
  return (
    <Modal bare onClose={onClose} width={620}>
      <div onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setHl((h) => Math.min(h + 1, show.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setHl((h) => Math.max(h - 1, 0)); } if (e.key === "Enter" && show[hl]) open(show[hl].id); }}>
        <div className="m-mh" style={{ gap: 8 }}><Search className="m-ic" /><input autoFocus className="m-input" style={{ border: 0, outline: 0, padding: 4 }} placeholder="Ara" aria-label="Ara" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="m-tabs" style={{ padding: "0 16px" }}>{["Tümü", "Yapıtlar", "Sohbetler", "Projeler", "Oturumlar", "Görevler", "Zamanlanmış görevler"].map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
        <div style={{ padding: "6px 10px 12px", minHeight: 220, overflow: "auto" }}>
          {show.length > 0 && <div className="m-note">Son kullanılanlar</div>}
          {show.map((c, i) => <button key={c.id} className={`m-mi ${i === hl ? "hl" : ""}`} onClick={() => open(c.id)} onMouseEnter={() => setHl(i)}><MessageCircle className="m-ic" />{c.title}</button>)}
          {show.length === 0 && <div className="m-note">Sonuç yok.</div>}
          {tab === "Tümü" && <><div className="m-note">Eylemler</div><button className="m-mi" onClick={() => { nav("/yeni"); onClose(); }}><Layers className="m-ic" />Yeni sohbet</button></>}
        </div>
      </div>
    </Modal>
  );
}

const LANGS: [string, string, string][] = [
  ["am", "አማርኛ", "Amharic"], ["bn", "বাংলা", "Bangla"], ["zh-CN", "中文（简体）", "Chinese (Simplified)"], ["zh-TW", "中文（繁體）", "Chinese (Traditional)"], ["da", "Dansk", "Danish"], ["nl", "Nederlands", "Dutch"],
  ["en-US", "English (United States)", "English (United States)"], ["fil", "Filipino", "Filipino"], ["fi", "Suomi", "Finnish"], ["fr-FR", "Français (France)", "French (France)"], ["de-DE", "Deutsch (Deutschland)", "German (Germany)"], ["hi", "हिन्दी (भारत)", "Hindi (India)"],
  ["id", "Indonesia", "Indonesian"], ["it", "Italiano (Italia)", "Italian (Italy)"], ["ja", "日本語 (日本)", "Japanese"], ["ko", "한국어", "Korean"], ["pl", "Polski", "Polish"], ["pt-BR", "Português (Brasil)", "Portuguese (Brazil)"],
  ["ru", "Русский", "Russian"], ["es", "Español", "Spanish"], ["sv", "Svenska", "Swedish"], ["tr", "Türkçe", "Turkish"], ["uk", "Українська", "Ukrainian"], ["ar", "العربية", "Arabic"],
];
export function LanguageModal({ onClose }: { onClose: () => void }) {
  const { settings } = useStore();
  const [q, setQ] = useState("");
  const list = LANGS.filter((l) => (l[1] + l[2]).toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal title="Dilinizi seçin" onClose={onClose} width={620}>
      <div style={{ padding: "12px 16px 0" }}><input autoFocus className="m-input" placeholder="Dil arayın" aria-label="Dil ara" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="m-lang">{list.map(([c, n, e]) => <button key={c} className={settings.lang === c ? "on" : ""} onClick={() => { setSetting("lang", c); onClose(); }}>{n}<small>{e}</small></button>)}</div>
    </Modal>
  );
}
