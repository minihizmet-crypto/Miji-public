import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ExternalLink, ListFilter, Plus, Search } from "lucide-react";
import { LOGO } from "./ui";
import { addProject, ago, deleteProject, useStore } from "./store";
import { useMini } from "./ctx";

export function Chats() {
  const { chats } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [find, setFind] = useState(false);
  const [sel, setSel] = useState(false);
  const list = [...chats].sort((a, b) => b.updated - a.updated).filter((c) => c.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="m-page"><div className="m-pw">
      <div className="m-ph"><h1 className="m-h1" style={{ margin: 0 }}>Sohbetler ve görevler</h1><span className="sp" />
        <button className="m-btn-ic" aria-label="Ara" onClick={() => setFind(!find)}><Search className="m-ic" /></button>
        <button className="m-btn-ic" aria-label="Filtrele"><ListFilter className="m-ic" /></button>
        <button className="m-light" onClick={() => setSel(!sel)}>Seç</button>
        <button className="m-dark" onClick={() => nav("/yeni")}>Yeni</button>
      </div>
      {find && <input className="m-input" style={{ marginTop: 12 }} autoFocus placeholder="Sohbetlerde ara" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Sohbetlerde ara" />}
      <div style={{ marginTop: 14 }}>
        {list.map((c) => <Link key={c.id} to={`/yeni/sohbet/${c.id}`} className="m-trow"><span>{c.title}</span><span>{ago(c.updated)}</span></Link>)}
        {list.length === 0 && <div className="m-note">Sohbet bulunamadı.</div>}
      </div>
    </div></div>
  );
}

export function Projects() {
  const { projects, chats } = useStore();
  const [name, setName] = useState("");
  return (
    <div className="m-page"><div className="m-pw">
      <h1 className="m-h1">Projeler</h1>
      <div style={{ display: "flex", gap: 8 }}>
        <input className="m-input" placeholder="Yeni proje adı" aria-label="Proje adı" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) { addProject(name); setName(""); } }} />
        <button className="m-dark" onClick={() => { if (name.trim()) { addProject(name); setName(""); } }}><Plus className="m-ic" style={{ verticalAlign: "-3px" }} /> Oluştur</button>
      </div>
      <div style={{ marginTop: 14 }}>
        {projects.map((p) => (
          <div key={p.id} className="m-trow" style={{ cursor: "default" }}><span>{p.name}</span><span>{chats.filter((c) => c.project === p.id).length} sohbet · <button style={{ border: 0, background: "none", color: "var(--danger)" }} onClick={() => deleteProject(p.id)}>Sil</button></span></div>
        ))}
        {projects.length === 0 && <div className="m-note">Henüz proje yok. Sohbetleri bir projede topla.</div>}
      </div>
    </div></div>
  );
}

export function Files() {
  return (
    <div className="m-page"><div className="m-pw">
      <h1 className="m-h1">Dosyalar</h1>
      <div className="m-note">Mini AI’nin oluşturduğu kod, belge ve tasarımlar burada toplanacak. Yakında.</div>
    </div></div>
  );
}

const CATALOG = [
  ["GitHub", "Depolarını oku, kod ara ve değişiklik öner", "Bağdaştırıcı"],
  ["Vercel", "Projelerini ve yayınlarını yönet", "Bağdaştırıcı"],
  ["Google Drive", "Dosyalarını ara, oku ve yükle", "Bağdaştırıcı"],
  ["Gmail", "Yanıt taslağı hazırla, gelen kutunu özetle", "Bağdaştırıcı"],
  ["Google Takvim", "Programını yönet, toplantı planla", "Bağdaştırıcı"],
  ["Notion", "Çalışma alanında ara ve güncelle", "Bağdaştırıcı"],
  ["Supabase", "Veritabanı ve kimlik doğrulama", "Bağdaştırıcı"],
  ["Telegram", "Mesajlaşma köprüsü", "Skills"],
];
export function Plugins() {
  const [tab, setTab] = useState("Tümü");
  const [q, setQ] = useState("");
  const items = CATALOG.filter((c) => (tab === "Tümü" || (tab === "Bağdaştırıcılar" ? c[2] === "Bağdaştırıcı" : c[2] === "Skills")) && c[0].toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="m-page"><div className="m-pw">
      <div className="m-ph"><h1 className="m-h1" style={{ margin: 0 }}>Eklentiler</h1></div>
      <div style={{ display: "flex", gap: 8, margin: "12px 0 0" }}>
        <input className="m-input" placeholder="Ara" aria-label="Eklenti ara" value={q} onChange={(e) => setQ(e.target.value)} /><button className="m-dark">Ekle</button>
      </div>
      <div className="m-tabs">{["Tümü", "Bağdaştırıcılar", "Skills"].map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
      <div className="m-sec" style={{ paddingLeft: 0 }}>En çok kullanılanlar</div>
      {items.map(([n, d, k]) => (
        <div key={n} className="m-plug"><span className="lg">{n[0]}</span><div style={{ flex: 1 }}>{n}<small>{d}</small><small>{k} · Yakında</small></div><button className="m-btn-ic" aria-label={`${n} ekle`} disabled><Plus className="m-ic" /></button></div>
      ))}
    </div></div>
  );
}

export function Downloads() {
  const nav = useNavigate();
  const card = (t: string, d: string, links: string[], big?: boolean) => (
    <div className="m-card" style={big ? { gridColumn: "1 / -1" } : undefined}>
      <div style={{ fontWeight: 500, marginBottom: 6 }}>{t}</div><div style={{ color: "var(--muted)", fontSize: 13, marginBottom: 12 }}>{d}</div>
      {links.map((l) => <div key={l} className="m-trow" style={{ padding: "10px 2px" }}><span style={{ color: "var(--text)" }}>{l}</span><ExternalLink className="m-ic" /></div>)}
    </div>
  );
  return (
    <div className="m-page" style={{ padding: 0 }}>
      <div style={{ padding: "12px 20px", borderBottom: "1px solid var(--line)", fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}><button className="m-btn-ic" aria-label="Geri" onClick={() => nav(-1)}><ArrowLeft className="m-ic" /></button>Uygulamalar ve uzantılar</div>
      <div className="m-pw" style={{ padding: "28px 20px 40px", maxWidth: 900 }}>
        <h1 className="m-h1" style={{ textAlign: "center", fontSize: 28 }}>Çalıştığın her yerde Mini AI ile daha fazlasını yap</h1>
        <div className="m-grid2">
          {card("Masaüstü", "Tek uygulamada sohbet et, dosyaların ve tarayıcınla çalış.", ["Windows için indir", "Linux için indir"], true)}
          {card("Mini Code", "Terminalinden veya IDE’nden geliştir, hata ayıkla ve yayınla.", ["Terminal", "VS Code", "Ajan sayfası"])}
          {card("Mobil", "Android uygulamasını edin, her yerde sohbet et.", ["Android (APK)", "Web uygulaması olarak ekle"])}
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const nav = useNavigate();
  return (
    <div className="m-login">
      <div style={{ display: "flex", alignItems: "center", gap: 8, position: "absolute", top: 18, left: 22, fontFamily: "var(--serif)", fontWeight: 600, fontSize: 18 }}><img src={LOGO} alt="" width={24} height={24} style={{ borderRadius: "50%" }} />Mini AI</div>
      <h1 style={{ fontFamily: "var(--serif)", fontWeight: 500, fontSize: 38, margin: 0 }}>Geleceği merak et</h1>
      <p style={{ margin: "0 0 14px", color: "var(--muted)" }}>Büyük hedeflerin için düşünce ortağın</p>
      <div className="card">
        <button className="m-lbtn" onClick={() => nav("/auth")}>Google ile devam et</button>
        <div style={{ fontSize: 11, color: "var(--muted)" }}>VEYA</div>
        <input className="m-input" type="email" placeholder="E-postanı gir" aria-label="E-posta" />
        <button className="m-lbtn dark" onClick={() => nav("/auth")}>E-posta ile devam et</button>
        <div style={{ fontSize: 11, color: "var(--muted)" }}>Devam ederek gizlilik politikasını okuduğunu beyan etmiş olursun. Başlamak ücretsiz.</div>
      </div>
      <button className="m-light" onClick={() => nav("/yeni")}>Misafir olarak dene</button>
    </div>
  );
}
