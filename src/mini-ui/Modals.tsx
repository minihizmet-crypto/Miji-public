import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Briefcase, Code, Copy, CreditCard, Layers, MessageCircle, Monitor, Moon, Palette, Plug, Search, Shield, Sun, User, ConciergeBell, FileText, Folder } from "lucide-react";
import { Modal } from "./ui";
import { ago, clearAllChats, exportAll, extractArtifacts, setSetting, useStore, type Settings } from "./store";
import { speak } from "./VoiceMode";
import { download } from "./Artifacts";
import { supabase } from "@/integrations/supabase/client";

const Row = ({ title, desc, children }: { title: string; desc?: string; children?: React.ReactNode }) => (
  <div className="m-set-row"><div style={{ flex: 1, minWidth: 0 }}>{title}{desc && <small>{desc}</small>}</div>{children}</div>
);
const Sw = ({ k, label, onChange }: { k: keyof Settings; label: string; onChange?: (v: boolean) => void }) => {
  const { settings } = useStore();
  const on = !!settings[k];
  return <button className={`m-sw ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => { setSetting(k, !on as any); onChange?.(!on); }} />;
};
const Sel = <K extends keyof Settings>({ k, opts, label }: { k: K; opts: [string, string][]; label: string }) => {
  const { settings } = useStore();
  return <select aria-label={label} value={String(settings[k])} onChange={(e) => setSetting(k, (typeof settings[k] === "number" ? Number(e.target.value) : e.target.value) as any)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
};

const TABS: [string, string, any][] = [
  ["hesap", "Hesap", User], ["faturalandirma", "Faturalandırma", CreditCard], ["|", "", null],
  ["gorunum", "Görünüm", Palette], ["mini", "Mini’niz", ConciergeBell], ["yetenekler", "Yetenekler", Briefcase], ["bildirimler", "Bildirimler", Bell], ["gizlilik", "Gizlilik", Shield], ["|", "", null],
  ["eklentiler", "Eklentiler", Plug], ["code", "Code", Code],
];

export function SettingsModal({ tab: first, onClose }: { tab?: string; onClose: () => void }) {
  const { settings, chats } = useStore();
  const user = (() => { try { const g = JSON.parse(localStorage.getItem("mini_ai_google_user") || "null"); return { name: g?.name || "Ahmet", email: g?.email || "", avatar: g?.picture }; } catch { return { name: "Ahmet", email: "", avatar: undefined as string | undefined }; } })();
  const nav = useNavigate();
  const [tab, setTab] = useState(first || "hesap");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState("");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { const f = () => { try { setVoices(speechSynthesis.getVoices()); } catch {} }; f(); try { speechSynthesis.onvoiceschanged = f; } catch {} }, []);
  const device = useMemo(() => { const u = navigator.userAgent; const b = /Edg\//.test(u) ? "Edge" : /Chrome\//.test(u) ? "Chrome" : /Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "Tarayıcı"; const o = /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac/.test(u) ? "macOS" : /Linux/.test(u) ? "Linux" : "—"; return `${b} (${o})`; }, []);
  const started = useMemo(() => Date.now(), []);

  const logoutAll = async () => {
    try { await supabase.auth.signOut({ scope: "global" } as any); } catch {}
    ["mini_ai_google_user", "mini_ai_guest_mode", "mini_ai_user_name"].forEach((k) => localStorage.removeItem(k));
    location.href = "/yeni/giris";
  };
  const askNotify = async (on: boolean) => {
    if (!on) return;
    const N = (globalThis as any).Notification;
    if (!N) { setSetting("notify", false); setNote("Bu tarayıcı bildirimleri desteklemiyor."); return; }
    const p = N.permission === "granted" ? "granted" : await N.requestPermission();
    if (p !== "granted") { setSetting("notify", false); setNote("Bildirim izni verilmedi; tarayıcı ayarlarından izin ver."); } else setNote("");
  };
  const avatar = (f?: File | null) => {
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type) || f.size > 10_000_000) { setNote("PNG, JPEG veya WebP, en fazla 10 MB."); return; }
    const img = new Image(); const url = URL.createObjectURL(f);
    img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; const s = Math.min(img.width, img.height); x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 128, 128); setSetting("avatar", c.toDataURL("image/jpeg", 0.85)); URL.revokeObjectURL(url); setNote(""); };
    img.src = url;
  };

  return (
    <Modal title="Ayarlar" onClose={onClose} width={760}>
      <div className="m-set" style={{ height: "min(560px,72dvh)" }}>
        <nav className="m-sl" aria-label="Ayar bölümleri">
          <div style={{ marginBottom: 10 }}><input className="m-input" placeholder="Ara" aria-label="Ayarlarda ara" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {TABS.filter((t) => t[0] === "|" || t[1].toLowerCase().includes(q.toLowerCase())).map((t, i) => t[0] === "|" ? <div key={i} className="m-hr" /> : (
            <button key={t[0]} className={`m-nav ${tab === t[0] ? "on" : ""}`} onClick={() => setTab(t[0])}>{(() => { const I = t[2]; return <I className="m-ic" />; })()}{t[1]}</button>
          ))}
        </nav>
        <div className="m-sr">
          {note && <div className="m-note" role="status" style={{ color: "var(--danger)", padding: "0 0 8px" }}>{note}</div>}
          {tab === "hesap" && <>
            <h3>Profil</h3>
            <Row title="Profil fotoğrafı" desc="PNG, JPEG veya WebP, en fazla 10 MB.">
              <button className="m-av" style={{ width: 40, height: 40, border: 0 }} aria-label="Fotoğraf değiştir" onClick={() => file.current?.click()}>{settings.avatar || user.avatar ? <img src={settings.avatar || user.avatar} alt="" /> : (settings.nickname || user.name).slice(0, 1).toUpperCase()}</button>
              <input ref={file} hidden type="file" accept="image/png,image/jpeg,image/webp" data-testid="avatar-input" onChange={(e) => { avatar(e.target.files?.[0]); e.target.value = ""; }} />
            </Row>
            <Row title="Ad soyad"><input className="m-input" style={{ width: 200 }} aria-label="Ad soyad" value={settings.fullName} placeholder={user.name} onChange={(e) => setSetting("fullName", e.target.value)} /></Row>
            <Row title="Mini size nasıl hitap etsin?"><input className="m-input" style={{ width: 200 }} aria-label="Hitap" value={settings.nickname} placeholder={user.name} onChange={(e) => setSetting("nickname", e.target.value)} /></Row>
            <Row title="İşinizi en iyi hangisi tanımlıyor?"><select aria-label="Meslek" value={settings.job} onChange={(e) => setSetting("job", e.target.value)}><option value="">Seç</option>{["Yazılım geliştirici", "Öğrenci", "Tasarımcı", "Girişimci", "Öğretmen", "Diğer"].map((j) => <option key={j}>{j}</option>)}</select></Row>
            <Row title="Kuruluş kimliği"><span style={{ fontSize: 11.5, display: "inline-flex", gap: 6, alignItems: "center" }}>{settings.orgId}<button className="m-btn-ic" style={{ width: 24, height: 24 }} aria-label="Kimliği kopyala" onClick={() => { navigator.clipboard?.writeText(settings.orgId); setCopied(true); setTimeout(() => setCopied(false), 1200); }}><Copy className="m-ic" style={{ width: 13, height: 13 }} /></button>{copied && "✓"}</span></Row>
            <div style={{ display: "flex", alignItems: "center", margin: "26px 0 8px" }}><h3 style={{ margin: 0, flex: 1 }}>Oturum açtığınız yerler</h3><button className="m-light" onClick={logoutAll}>Tüm cihazlarda oturumu kapat</button></div>
            <table className="m-t"><thead><tr><th>Cihaz</th><th>Oturum açma zamanı</th><th>Son etkinlik</th></tr></thead><tbody>
              <tr><td>{device} <span className="m-pill">Mevcut</span></td><td>{new Date(started).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td><td>{ago(Date.now())}</td></tr></tbody></table>
          </>}
          {tab === "faturalandirma" && <>
            <h3>Plan</h3>
            <div className="m-card"><b style={{ fontWeight: 500 }}>Ücretsiz plan</b><p style={{ color: "var(--muted)", margin: "6px 0 0" }}>Joy 5, Mini Hızlı, web araması, dosya ekleme ve ajan ücretsiz. Ücretli plan seçenekleri çok yakında.</p></div>
          </>}
          {tab === "gorunum" && <>
            <h3>Genel</h3>
            <Row title="Tema"><div className="m-th">{([["system", Monitor, "Sistem"], ["light", Sun, "Açık"], ["dark", Moon, "Koyu"]] as const).map(([v, I, l]) => <button key={v} aria-label={l} title={l} className={settings.theme === v ? "on" : ""} onClick={() => setSetting("theme", v)}><I className="m-ic" /></button>)}</div></Row>
            <Row title="Arayüz yazı tipi"><Sel label="Arayüz yazı tipi" k="uiFont" opts={[["default", "Varsayılan · Inter"], ["system", "Sistem yazı tipi"]]} /></Row>
            <Row title="Yanıt yazı tipi"><Sel label="Yanıt yazı tipi" k="replyFont" opts={[["serif", "Serif"], ["sans", "Sans"]]} /></Row>
            <Row title="Sohbet dökümü genişliği"><Sel label="Sohbet genişliği" k="width" opts={[["narrow", "Dar"], ["wide", "Geniş"]]} /></Row>
            <h3 style={{ margin: "24px 0 4px" }}>Erişilebilirlik</h3>
            <Row title="Hareket" desc="Animasyonları azaltın."><Sel label="Hareket" k="motion" opts={[["system", "Sistem"], ["reduce", "Azalt"]]} /></Row>
            <Row title="Kontrast" desc="Metin ve çizgilerde renk kontrastını artırın."><Sel label="Kontrast" k="contrast" opts={[["system", "Sistem"], ["high", "Yüksek"]]} /></Row>
          </>}
          {tab === "mini" && <>
            <h3>Mini’niz</h3>
            <div className="m-note" style={{ padding: "0 0 8px" }}>Buraya yazdıkların her sohbette Mini’ye iletilir (ör. “Kısa ve Türkçe cevap ver”).</div>
            <textarea className="m-input" rows={8} aria-label="Kalıcı talimatlar" placeholder="Kalıcı talimatlar" value={settings.instructions} onChange={(e) => setSetting("instructions", e.target.value.slice(0, 3000))} />
            <div className="m-note" style={{ padding: "6px 0 0", textAlign: "right" }}>{settings.instructions.length}/3000</div>
          </>}
          {tab === "yetenekler" && <>
            <h3>Yetenekler</h3>
            <Row title="Web araması" desc="Güncel sorularda internette arar ve kaynakları gösterir."><Sw k="webSearch" label="Web araması" /></Row>
            <Row title="Komut çalıştırma" desc="Mini gerektiğinde kod/komut çalıştırır (bash, python, node…) ve çıktıyı sohbette gösterir."><Sw k="runCommands" label="Komut çalıştırma" /></Row>
            <Row title="Dosya yükleme" desc="Görsel ve metin/kod dosyası eklemeye izin verin."><Sw k="uploads" label="Dosya yükleme" /></Row>
            <Row title="Yapıt kartları" desc="Yanıttaki kod ve sayfaları önizleme/indirme kartı olarak gösterin."><Sw k="showArtifacts" label="Yapıt kartları" /></Row>
            <Row title="Hava durumu eklentisi" desc="Şehir sorulduğunda canlı veri getirir."><Sw k="plugWeather" label="Hava durumu" /></Row>
            <Row title="Sayfa okuyucu eklentisi" desc="Mesajındaki bağlantıların içeriğini okur."><Sw k="plugPages" label="Sayfa okuyucu" /></Row>
            <h3 style={{ margin: "24px 0 4px" }}>Ses</h3>
            <Row title="Konuşma dili"><Sel label="Konuşma dili" k="lang" opts={[["tr", "Türkçe"], ["en-US", "English"], ["de-DE", "Deutsch"], ["fr-FR", "Français"], ["es-ES", "Español"]]} /></Row>
            <Row title="Stil"><select aria-label="Ses" value={settings.voiceName} onChange={(e) => setSetting("voiceName", e.target.value)}><option value="">Varsayılan</option>{voices.filter((v) => v.lang.toLowerCase().startsWith(settings.lang.slice(0, 2))).map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}</select></Row>
            <Row title="Hız"><Sel label="Konuşma hızı" k="voiceRate" opts={[["0.8", "Yavaş"], ["1", "Normal"], ["1.25", "Hızlı"]]} /></Row>
            <div style={{ paddingTop: 10 }}><button className="m-light" onClick={() => speak("Merhaba, ben Mini. Sesim böyle.")}>Sesi dene</button></div>
          </>}
          {tab === "bildirimler" && <>
            <h3>Bildirimler</h3>
            <Row title="Yanıt hazır olunca bildir" desc="Sekme arka plandayken Mini yanıtı bitirirse tarayıcı bildirimi gönderir."><Sw k="notify" label="Bildirimler" onChange={askNotify} /></Row>
          </>}
          {tab === "gizlilik" && <>
            <h3>Gizlilik</h3>
            <div className="m-note" style={{ padding: "0 0 8px" }}>Sohbetlerin bu cihazın tarayıcısında saklanır; yanıt üretmek için mesajlar Mini AI sunucusuna gönderilir.</div>
            <Row title="Verileri dışa aktar" desc={`${chats.length} sohbet, projeler ve yetenekler JSON olarak indirilir.`}><button className="m-light" onClick={() => download("mini-ai-yedek.json", exportAll(), "json")}>Dışa aktar</button></Row>
            <Row title="Tüm sohbetleri sil" desc="Bu cihazdaki tüm sohbetler kalıcı olarak silinir."><button className="m-light" style={{ color: "var(--danger)" }} onClick={() => setConfirm(true)}>Hepsini sil</button></Row>
          </>}
          {tab === "eklentiler" && <><h3>Eklentiler</h3><div style={{ paddingTop: 6 }}><button className="m-dark" onClick={() => { onClose(); nav("/yeni/eklentiler"); }}>Eklentileri yönet</button></div></>}
          {tab === "code" && <><h3>Code</h3><div style={{ paddingTop: 6 }}><button className="m-dark" onClick={() => { onClose(); nav("/agent"); }}>Mini Code ajanını aç</button></div></>}
        </div>
      </div>
      {confirm && (
        <Modal bare onClose={() => setConfirm(false)} width={320}><div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
          <b style={{ fontWeight: 500 }}>Tüm sohbetler silinsin mi?</b><div style={{ color: "var(--muted)", fontSize: 12.5 }}>Bu işlem geri alınamaz.</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}><button className="m-light" onClick={() => setConfirm(false)}>İptal</button>
            <button className="m-light" style={{ color: "var(--danger)", border: "1px solid var(--danger)", background: "none" }} onClick={() => { clearAllChats(); setConfirm(false); nav("/yeni"); }}>Sil</button></div></div></Modal>
      )}
    </Modal>
  );
}

export function SearchModal({ onClose }: { onClose: () => void }) {
  const { chats, projects } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("Tümü");
  const [hl, setHl] = useState(0);
  const lq = q.toLowerCase();
  const rows = useMemo(() => {
    const r: { key: string; icon: any; label: string; go: string }[] = [];
    if (tab === "Tümü" || tab === "Sohbetler")
      [...chats].sort((a, b) => b.updated - a.updated).filter((c) => !lq || c.title.toLowerCase().includes(lq) || c.msgs.some((m) => m.text.toLowerCase().includes(lq))).slice(0, 8).forEach((c) => r.push({ key: "c" + c.id, icon: MessageCircle, label: c.title, go: `/yeni/sohbet/${c.id}` }));
    if (tab === "Tümü" || tab === "Yapıtlar")
      chats.flatMap((c) => extractArtifacts(c)).filter((a) => !lq || a.title.toLowerCase().includes(lq) || a.code.toLowerCase().includes(lq)).slice(0, 5).forEach((a) => r.push({ key: "a" + a.id, icon: FileText, label: `${a.title} · ${a.chatTitle}`, go: `/yeni/sohbet/${a.chatId}` }));
    if (tab === "Tümü" || tab === "Projeler")
      projects.filter((p) => !lq || p.name.toLowerCase().includes(lq)).slice(0, 5).forEach((p) => r.push({ key: "p" + p.id, icon: Folder, label: p.name, go: `/yeni/proje/${p.id}` }));
    return r;
  }, [chats, projects, lq, tab]);
  useEffect(() => setHl(0), [q, tab]);
  const open = (go: string) => { nav(go); onClose(); };
  return (
    <Modal bare onClose={onClose} width={620}>
      <div onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setHl((h) => Math.min(h + 1, rows.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setHl((h) => Math.max(h - 1, 0)); } if (e.key === "Enter" && rows[hl]) open(rows[hl].go); }}>
        <div className="m-mh" style={{ gap: 8 }}><Search className="m-ic" /><input autoFocus className="m-input" style={{ border: 0, outline: 0, padding: 4 }} placeholder="Ara" aria-label="Ara" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="m-tabs" style={{ padding: "0 16px" }}>{["Tümü", "Yapıtlar", "Sohbetler", "Projeler"].map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
        <div style={{ padding: "6px 10px 12px", minHeight: 220, overflow: "auto" }}>
          {rows.length > 0 && <div className="m-note">{q ? "Sonuçlar" : "Son kullanılanlar"}</div>}
          {rows.map((r, i) => <button key={r.key} className={`m-mi ${i === hl ? "hl" : ""}`} onClick={() => open(r.go)} onMouseEnter={() => setHl(i)}><r.icon className="m-ic" /><span className="grow" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</span></button>)}
          {rows.length === 0 && <div className="m-note">Sonuç yok.</div>}
          {tab === "Tümü" && <><div className="m-note">Eylemler</div><button className="m-mi" onClick={() => open("/yeni")}><Layers className="m-ic" />Yeni sohbet</button></>}
        </div>
      </div>
    </Modal>
  );
}

const LANGS: [string, string, string][] = [
  ["am", "አማርኛ", "Amharic"], ["bn", "বাংলা", "Bangla"], ["zh-CN", "中文（简体）", "Chinese (Simplified)"], ["zh-TW", "中文（繁體）", "Chinese (Traditional)"], ["da", "Dansk", "Danish"], ["nl", "Nederlands", "Dutch"],
  ["en-US", "English (United States)", "English (United States)"], ["fil", "Filipino", "Filipino"], ["fi", "Suomi", "Finnish"], ["fr-FR", "Français (France)", "French (France)"], ["de-DE", "Deutsch (Deutschland)", "German (Germany)"], ["hi", "हिन्दी (भारत)", "Hindi (India)"],
  ["id", "Indonesia", "Indonesian"], ["it", "Italiano (Italia)", "Italian (Italy)"], ["ja", "日本語 (日本)", "Japanese"], ["ko", "한국어", "Korean"], ["pl", "Polski", "Polish"], ["pt-BR", "Português (Brasil)", "Portuguese (Brazil)"],
  ["ru", "Русский", "Russian"], ["es-ES", "Español", "Spanish"], ["sv", "Svenska", "Swedish"], ["tr", "Türkçe", "Turkish"], ["uk", "Українська", "Ukrainian"], ["ar", "العربية", "Arabic"],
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
