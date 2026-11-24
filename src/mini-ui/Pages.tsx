import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Download, ExternalLink, FileText, ListFilter, Pencil, Pin, Plus, Search, Trash2 } from "lucide-react";
import { LOGO, Markdown, Modal, Pop } from "./ui";
import { addProject, addSkill, ago, createChat, deleteChats, deleteProject, deleteSkill, extractArtifacts, importChat, patchChat, patchProject, patchSkill, setSetting, useStore, type Artifact } from "./store";
import { ArtifactModal, download } from "./Artifacts";
import { decodeChat, type SharedChat } from "./share";
import Composer from "./Composer";
import { askLocation, disconnectGoogle, getGoogle, getMaps, setMaps, setYoutube, startGoogleAuth, youtubeOn } from "@/lib/connectors";
import { send, useBusy } from "./chat";

export function Chats() {
  const { chats, projects } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [find, setFind] = useState(false);
  const [sel, setSel] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [fm, setFm] = useState(false);
  const [filter, setFilter] = useState<"all" | "pinned" | "project">("all");
  const [order, setOrder] = useState<"new" | "old">("new");
  const [confirm, setConfirm] = useState(false);
  const list = chats
    .filter((c) => (filter === "pinned" ? c.pinned : filter === "project" ? c.project : true))
    .filter((c) => !q || c.title.toLowerCase().includes(q.toLowerCase()) || c.msgs.some((m) => m.text.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (order === "new" ? b.updated - a.updated : a.updated - b.updated));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <div className="m-page"><div className="m-pw">
      <div className="m-ph" style={{ marginLeft: 36 }}><h1 className="m-h1" style={{ margin: 0 }}>Sohbetler ve görevler</h1><span className="sp" />
        <button className="m-btn-ic" aria-label="Ara" onClick={() => setFind(!find)}><Search className="m-ic" /></button>
        <div style={{ position: "relative" }}>
          <button className="m-btn-ic" aria-label="Filtrele" onClick={() => setFm(!fm)}><ListFilter className="m-ic" /></button>
          {fm && (
            <Pop onClose={() => setFm(false)} style={{ right: 0, top: 36, width: 190 }}>
              {([["all", "Tümü"], ["pinned", "Sabitlenmiş"], ["project", "Projedekiler"]] as const).map(([v, l]) => <button key={v} className="m-mi" onClick={() => { setFilter(v); setFm(false); }}>{l}{filter === v && " ✓"}</button>)}
              <div className="m-hr" />
              {([["new", "Önce en yeni"], ["old", "Önce en eski"]] as const).map(([v, l]) => <button key={v} className="m-mi" onClick={() => { setOrder(v); setFm(false); }}>{l}{order === v && " ✓"}</button>)}
            </Pop>
          )}
        </div>
        <button className="m-light" onClick={() => { setSel(!sel); setPicked([]); }}>{sel ? "Bitti" : "Seç"}</button>
        <button className="m-dark" onClick={() => nav("/yeni")}>Yeni</button>
      </div>
      {find && <input className="m-input" style={{ marginTop: 12 }} autoFocus placeholder="Sohbetlerde ara" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Sohbetlerde ara" />}
      {sel && picked.length > 0 && (
        <div style={{ display: "flex", gap: 8, margin: "12px 0 0", alignItems: "center" }}><span style={{ flex: 1 }}>{picked.length} seçili</span>
          <button className="m-light" onClick={() => { picked.forEach((id) => patchChat(id, (c) => ({ ...c, pinned: true }))); setPicked([]); }}><Pin className="m-ic" style={{ verticalAlign: "-3px" }} /> Sabitle</button>
          <button className="m-light" style={{ color: "var(--danger)" }} onClick={() => setConfirm(true)}><Trash2 className="m-ic" style={{ verticalAlign: "-3px" }} /> Sil</button></div>
      )}
      <div style={{ marginTop: 14 }}>
        {list.map((c) => (
          <div key={c.id} style={{ display: "flex", alignItems: "center" }}>
            {sel && <input className="m-check" type="checkbox" aria-label={`${c.title} seç`} checked={picked.includes(c.id)} onChange={() => toggle(c.id)} style={{ marginRight: 10 }} />}
            <Link to={`/yeni/sohbet/${c.id}`} className="m-trow" style={{ flex: 1 }}><span>{c.pinned ? "📌 " : ""}{c.title}{c.project ? ` · ${projects.find((p) => p.id === c.project)?.name || ""}` : ""}</span><span>{ago(c.updated)}</span></Link>
          </div>
        ))}
        {list.length === 0 && <div className="m-note">Sohbet bulunamadı.</div>}
      </div>
      {confirm && (
        <Modal bare onClose={() => setConfirm(false)} width={320}><div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
          <b style={{ fontWeight: 500 }}>{picked.length} sohbet silinsin mi?</b><div style={{ color: "var(--muted)", fontSize: 12.5 }}>Bu işlem geri alınamaz.</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}><button className="m-light" onClick={() => setConfirm(false)}>İptal</button>
            <button className="m-light" style={{ color: "var(--danger)", border: "1px solid var(--danger)", background: "none" }} onClick={() => { deleteChats(picked); setPicked([]); setConfirm(false); }}>Sil</button></div></div></Modal>
      )}
    </div></div>
  );
}

export function Projects() {
  const { projects, chats } = useStore();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const add = () => { if (!name.trim()) return; const p = addProject(name); setName(""); nav(`/yeni/proje/${p.id}`); };
  return (
    <div className="m-page"><div className="m-pw">
      <h1 className="m-h1" style={{ marginLeft: 36 }}>Projeler</h1>
      <div style={{ display: "flex", gap: 8 }}>
        <input className="m-input" placeholder="Yeni proje adı" aria-label="Proje adı" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
        <button className="m-dark" onClick={add}><Plus className="m-ic" style={{ verticalAlign: "-3px" }} /> Oluştur</button>
      </div>
      <div style={{ marginTop: 14 }}>
        {projects.map((p) => <Link key={p.id} to={`/yeni/proje/${p.id}`} className="m-trow"><span>{p.name}</span><span>{chats.filter((c) => c.project === p.id).length} sohbet</span></Link>)}
        {projects.length === 0 && <div className="m-note">Henüz proje yok. Proje oluştur; talimatları o projedeki tüm sohbetlere uygulanır.</div>}
      </div>
    </div></div>
  );
}

export function ProjectDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { projects, chats } = useStore();
  const busy = useBusy();
  const p = projects.find((x) => x.id === id);
  const [name, setName] = useState(p?.name || "");
  const [ins, setIns] = useState(p?.instructions || "");
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setName(p?.name || ""); setIns(p?.instructions || ""); }, [p?.id]); // eslint-disable-line
  if (!p) return <div className="m-page"><div className="m-pw"><div className="m-note">Proje bulunamadı. <Link to="/yeni/projeler">Projelere dön</Link></div></div></div>;
  const mine = chats.filter((c) => c.project === p.id).sort((a, b) => b.updated - a.updated);
  const start = (text: string, a: any[]) => { const c = createChat("Yeni sohbet", p.id); nav(`/yeni/sohbet/${c.id}`); send(c.id, text, a); };
  return (
    <div className="m-page"><div className="m-pw">
      <div className="m-ph" style={{ marginLeft: 36 }}>
        <input className="m-h1 m-input" style={{ margin: 0, fontSize: 22, border: 0, background: "none", padding: 0 }} aria-label="Proje adı" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => patchProject(p.id, (x) => ({ ...x, name: name.trim() || x.name }))} />
        <button className="m-btn-ic" aria-label="Projeyi sil" onClick={() => setConfirm(true)}><Trash2 className="m-ic" /></button>
      </div>
      <div style={{ margin: "14px 0" }}><Composer onSend={start} busy={!!busy} placeholder={`${p.name} projesinde yeni sohbet`} project={p.id} /></div>
      <h3 style={{ fontSize: 13.5, margin: "18px 0 6px" }}>Proje talimatları</h3>
      <textarea className="m-input" rows={4} aria-label="Proje talimatları" placeholder="Bu projedeki tüm sohbetlerde Mini'nin uyacağı kurallar" value={ins} onChange={(e) => { setIns(e.target.value); setSaved(false); }} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8, alignItems: "center" }}>{saved && <span className="m-note">Kaydedildi</span>}<button className="m-dark" onClick={() => { patchProject(p.id, (x) => ({ ...x, instructions: ins })); setSaved(true); }}>Kaydet</button></div>
      <h3 style={{ fontSize: 13.5, margin: "18px 0 0" }}>Sohbetler</h3>
      {mine.map((c) => <Link key={c.id} to={`/yeni/sohbet/${c.id}`} className="m-trow"><span>{c.title}</span><span>{ago(c.updated)}</span></Link>)}
      {mine.length === 0 && <div className="m-note">Bu projede henüz sohbet yok.</div>}
      {confirm && (
        <Modal bare onClose={() => setConfirm(false)} width={320}><div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
          <b style={{ fontWeight: 500 }}>Proje silinsin mi?</b><div style={{ color: "var(--muted)", fontSize: 12.5 }}>Sohbetler silinmez, yalnızca projeden çıkarılır.</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}><button className="m-light" onClick={() => setConfirm(false)}>İptal</button>
            <button className="m-light" style={{ color: "var(--danger)", border: "1px solid var(--danger)", background: "none" }} onClick={() => { deleteProject(p.id); nav("/yeni/projeler"); }}>Sil</button></div></div></Modal>
      )}
    </div></div>
  );
}

export function Files() {
  const { chats } = useStore();
  const [tab, setTab] = useState<"Tümü" | "Kod" | "Yüklenenler">("Tümü");
  const [open, setOpen] = useState<Artifact | null>(null);
  const arts = useMemo(() => chats.flatMap((c) => extractArtifacts(c)).sort((a, b) => b.at - a.at), [chats]);
  const ups = useMemo(() => chats.flatMap((c) => c.msgs.flatMap((m) => (m.attachments || []).map((a, i) => ({ ...a, id: `${m.id}-${i}`, chatId: c.id, chatTitle: c.title, at: m.at })))), [chats]);
  return (
    <div className="m-page"><div className="m-pw">
      <h1 className="m-h1" style={{ marginLeft: 36 }}>Dosyalar</h1>
      <div className="m-tabs">{(["Tümü", "Kod", "Yüklenenler"] as const).map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab !== "Yüklenenler" && arts.map((a) => (
        <div key={a.id} className="m-plug"><span className="lg"><FileText className="m-ic" /></span>
          <button style={{ flex: 1, border: 0, background: "none", textAlign: "left" }} onClick={() => setOpen(a)}>{a.title}<small>{a.chatTitle} · {ago(a.at)}</small></button>
          <button className="m-btn-ic" aria-label={`${a.title} indir`} onClick={() => download(a.title, a.code, a.lang)}><Download className="m-ic" /></button>
          <Link className="m-btn-ic" aria-label="Sohbete git" to={`/yeni/sohbet/${a.chatId}`}><ExternalLink className="m-ic" /></Link></div>
      ))}
      {tab !== "Kod" && ups.map((u) => (
        <div key={u.id} className="m-plug"><span className="lg">{u.kind === "image" ? <img src={u.data} alt="" style={{ width: 32, height: 32, objectFit: "cover", borderRadius: 8 }} /> : <FileText className="m-ic" />}</span>
          <div style={{ flex: 1 }}>{u.name}<small>{u.chatTitle} · {ago(u.at)}</small></div>
          <a className="m-btn-ic" aria-label={`${u.name} indir`} href={u.kind === "image" ? u.data : `data:text/plain;charset=utf-8,${encodeURIComponent(u.data)}`} download={u.name}><Download className="m-ic" /></a></div>
      ))}
      {((tab === "Tümü" && !arts.length && !ups.length) || (tab === "Kod" && !arts.length) || (tab === "Yüklenenler" && !ups.length)) && <div className="m-note">Burada henüz bir şey yok. Mini’nin yazdığı kodlar ve yüklediğin dosyalar otomatik toplanır.</div>}
      {open && <ArtifactModal a={open} onClose={() => setOpen(null)} />}
    </div></div>
  );
}

function SkillForm({ initial, onClose }: { initial?: { id: string; name: string; desc: string; prompt: string }; onClose: () => void }) {
  const [n, setN] = useState(initial?.name || "");
  const [d, setD] = useState(initial?.desc || "");
  const [p, setP] = useState(initial?.prompt || "");
  const ok = n.trim() && p.trim();
  return (
    <Modal title={initial ? "Yeteneği düzenle" : "Yetenek ekle"} onClose={onClose} width={460}>
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        <input className="m-input" aria-label="Yetenek adı" placeholder="Ad (ör. Hukuk asistanı)" value={n} onChange={(e) => setN(e.target.value)} />
        <input className="m-input" aria-label="Kısa açıklama" placeholder="Kısa açıklama" value={d} onChange={(e) => setD(e.target.value)} />
        <textarea className="m-input" rows={5} aria-label="Talimat" placeholder="Mini bu yetenek açıkken nasıl davransın? (ör. Her cevabı resmi dille ve madde madde yaz.)" value={p} onChange={(e) => setP(e.target.value)} />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}><button className="m-light" onClick={onClose}>Vazgeç</button>
          <button className="m-dark" disabled={!ok} onClick={() => { if (initial) patchSkill(initial.id, (s) => ({ ...s, name: n.trim(), desc: d.trim(), prompt: p.trim() })); else addSkill(n, d, p); onClose(); }}>Kaydet</button></div>
      </div>
    </Modal>
  );
}


/** Eski sürümdeki gerçek bağdaştırıcılar: Google Workspace (Gmail + Drive, salt okunur), YouTube, Haritalar. Ajan modunda kullanılır. */
export function Connectors({ q }: { q: string }) {
  const [, setTick] = useState(0);
  const bump = () => setTick((t) => t + 1);
  const [note, setNote] = useState("");
  const g = getGoogle(), yt = youtubeOn(), mp = getMaps();
  const show = (...k: string[]) => !q || k.some((x) => x.includes(q.toLowerCase()));
  const hasLoc = typeof mp?.lat === "number" && typeof mp?.lon === "number";
  return (
    <>
      {note && <div className="m-note" role="status" style={{ color: "var(--danger)", padding: "6px 0" }}>{note}</div>}
      {show("google workspace", "gmail", "drive") && (
        <div className="m-plug"><span className="lg">G</span>
          <div style={{ flex: 1 }}>Google Workspace<small>Gmail’de e-posta arama/okuma, Drive’da dosya arama/okuma. Salt okunur: e-posta göndermez, silmez, dosya değiştirmez.</small>
            <small>{g ? `Bağlı hesap: ${g.email || "Google hesabı"}` : "Bağlı değil"} · Ajan modunda kullanılır</small></div>
          {g ? <button className="m-light" onClick={async () => { await disconnectGoogle(); bump(); }}>Bağlantıyı kes</button> : <button className="m-dark" onClick={() => startGoogleAuth()}>Google ile bağlan</button>}
        </div>
      )}
      {show("youtube") && (
        <div className="m-plug"><span className="lg">Y</span>
          <div style={{ flex: 1 }}>YouTube<small>Herkese açık videoları arar ve bilgi getirir. Ajan modunda kullanılır.</small></div>
          <button className={`m-sw ${yt ? "on" : ""}`} role="switch" aria-checked={yt} aria-label="YouTube" onClick={() => { setYoutube(!yt); bump(); }} />
        </div>
      )}
      {show("haritalar", "harita", "maps") && (
        <div className="m-plug"><span className="lg">H</span>
          <div style={{ flex: 1 }}>Haritalar (OpenStreetMap)<small>“Yakınımdaki…” gibi sorular için isteğe bağlı yaklaşık konum (~1 km). Ajan modunda kullanılır.</small>
            <small>{mp?.off ? "Kapalı" : hasLoc ? `Yaklaşık konum paylaşıldı (${mp!.lat}, ${mp!.lon})` : "Açık · yer adıyla arama"}</small></div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <button className="m-light" onClick={async () => { const l = await askLocation(); if (l) { setMaps({ lat: l.lat, lon: l.lon }); setNote(""); } else setNote("Konum alınamadı; tarayıcıdan konum izni ver."); bump(); }}>Konumu paylaş</button>
            {hasLoc && <button className="m-light" onClick={() => { setMaps(null); bump(); }}>Konumu sil</button>}
            <button className="m-light" onClick={() => { setMaps(mp?.off ? null : { off: true }); bump(); }}>{mp?.off ? "Aç" : "Kapat"}</button>
          </div>
        </div>
      )}
    </>
  );
}

export function Plugins() {
  const { settings, skills } = useStore();
  const [tab, setTab] = useState("Tümü");
  const [q, setQ] = useState("");
  const [form, setForm] = useState<null | "new" | string>(null);
  const has = (s: string) => s.toLowerCase().includes(q.toLowerCase());
  const builtin = [
    { k: "webSearch" as const, n: "Web araması", d: "Güncel sorularda internette arar, kaynakları gösterir", t: "Bağdaştırıcı" },
    { k: "runCommands" as const, n: "Komut çalıştırıcı", d: "bash, python, node, java… kodu sandbox'ta çalıştırır, çıktıyı sohbette gösterir", t: "Bağdaştırıcı" },
    { k: "plugWeather" as const, n: "Hava durumu", d: "Şehir sorulduğunda canlı hava durumunu getirir", t: "Bağdaştırıcı" },
    { k: "plugPages" as const, n: "Sayfa okuyucu", d: "Mesajındaki bağlantıların içeriğini okur", t: "Bağdaştırıcı" },
  ].filter((b) => has(b.n) && (tab === "Tümü" || tab === "Bağdaştırıcılar"));
  const sk = skills.filter((s) => has(s.name) && (tab === "Tümü" || tab === "Skills"));
  const editing = form && form !== "new" ? skills.find((s) => s.id === form) : undefined;
  return (
    <div className="m-page"><div className="m-pw">
      <h1 className="m-h1" style={{ marginLeft: 36 }}>Eklentiler</h1>
      <div style={{ display: "flex", gap: 8 }}>
        <input className="m-input" placeholder="Ara" aria-label="Eklenti ara" value={q} onChange={(e) => setQ(e.target.value)} /><button className="m-dark" onClick={() => setForm("new")}>Ekle</button>
      </div>
      <div className="m-tabs">{["Tümü", "Bağdaştırıcılar", "Skills"].map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
      {(tab === "Tümü" || tab === "Bağdaştırıcılar") && <><div className="m-sec" style={{ paddingLeft: 0 }}>Hesap bağlantıları</div><Connectors q={q} /></>}
      {builtin.length > 0 && <div className="m-sec" style={{ paddingLeft: 0 }}>Bağdaştırıcılar</div>}
      {builtin.map((b) => (
        <div key={b.k} className="m-plug"><span className="lg">{b.n[0]}</span><div style={{ flex: 1 }}>{b.n}<small>{b.d}</small></div>
          <button className={`m-sw ${settings[b.k] ? "on" : ""}`} role="switch" aria-checked={!!settings[b.k]} aria-label={b.n} onClick={() => setSetting(b.k, !settings[b.k])} /></div>
      ))}
      {sk.length > 0 && <div className="m-sec" style={{ paddingLeft: 0 }}>Skills</div>}
      {sk.map((s) => (
        <div key={s.id} className="m-plug"><span className="lg">{s.name[0]}</span><div style={{ flex: 1 }}>{s.name}<small>{s.desc}</small></div>
          <button className="m-btn-ic" aria-label={`${s.name} düzenle`} onClick={() => setForm(s.id)}><Pencil className="m-ic" /></button>
          <button className="m-btn-ic" aria-label={`${s.name} sil`} onClick={() => deleteSkill(s.id)}><Trash2 className="m-ic" /></button>
          <button className={`m-sw ${s.on ? "on" : ""}`} role="switch" aria-checked={s.on} aria-label={s.name} onClick={() => patchSkill(s.id, (x) => ({ ...x, on: !x.on }))} /></div>
      ))}
      {form && <SkillForm key={String(form)} initial={editing} onClose={() => setForm(null)} />}
    </div></div>
  );
}

export function Downloads() {
  const nav = useNavigate();
  const [msg, setMsg] = useState("");
  const [deferred, setDeferred] = useState<any>(null);
  useEffect(() => { const f = (e: any) => { e.preventDefault(); setDeferred(e); }; window.addEventListener("beforeinstallprompt", f); return () => window.removeEventListener("beforeinstallprompt", f); }, []);
  const install = async () => { if (deferred) { deferred.prompt(); setDeferred(null); } else setMsg("Tarayıcı menüsünden “Ana ekrana ekle” / “Uygulamayı yükle” seçeneğini kullan."); };
  return (
    <div className="m-page" style={{ padding: 0 }}>
      <div style={{ padding: "12px 20px", borderBottom: "1px solid var(--line)", fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}><button className="m-btn-ic" aria-label="Geri" onClick={() => nav(-1)}><ArrowLeft className="m-ic" /></button>Uygulamalar ve uzantılar</div>
      <div className="m-pw" style={{ padding: "28px 20px 40px", maxWidth: 900 }}>
        <h1 className="m-h1" style={{ textAlign: "center", fontSize: 28 }}>Çalıştığın her yerde Mini AI ile daha fazlasını yap</h1>
        <div className="m-grid2">
          <div className="m-card"><b style={{ fontWeight: 500 }}>Uygulama olarak yükle</b><p style={{ color: "var(--muted)", fontSize: 13 }}>Mini AI’yi telefonuna veya bilgisayarına uygulama gibi ekle.</p>
            <button className="m-dark" onClick={install}>Yükle</button>{msg && <div className="m-note" style={{ padding: "8px 0 0" }}>{msg}</div>}</div>
          <div className="m-card"><b style={{ fontWeight: 500 }}>Mini Code (Ajan)</b><p style={{ color: "var(--muted)", fontSize: 13 }}>Kod yazan, hata ayıklayan ve yayınlayan ajanı aç.</p><button className="m-dark" onClick={() => nav("/agent")}>Ajanı aç</button></div>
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
      <button className="m-light" onClick={() => { localStorage.setItem("mini_ai_guest_mode", "1"); nav("/yeni"); }}>Misafir olarak dene</button>
    </div>
  );
}

export function Shared() {
  const nav = useNavigate();
  const [data, setData] = useState<SharedChat | null | undefined>(undefined);
  useEffect(() => {
    const m = /[#&]d=([^&]+)/.exec(location.hash);
    if (!m) { setData(null); return; }
    decodeChat(m[1]).then(setData);
  }, []);
  if (data === undefined) return <div className="m-page"><div className="m-note">Yükleniyor…</div></div>;
  if (!data) return <div className="m-page"><div className="m-pw"><h1 className="m-h1">Bağlantı geçersiz</h1><div className="m-note">Paylaşılan sohbet çözülemedi; bağlantı kesilmiş olabilir.</div><button className="m-dark" onClick={() => nav("/yeni")}>Mini AI’ye git</button></div></div>;
  return (
    <div className="m-page"><div className="m-pw">
      <div className="m-ph"><h1 className="m-h1" style={{ margin: 0 }}>{data.t}</h1><span className="sp" />
        <button className="m-dark" disabled={!data.m.length} onClick={() => { const c = importChat(data.t, data.m.map((x) => ({ role: x.r === "u" ? "user" : "assistant", text: x.x }))); nav(`/yeni/sohbet/${c.id}`); }}>Sohbeti kendi hesabıma kopyala</button></div>
      <div className="m-note" style={{ padding: "6px 0 12px" }}>Salt okunur paylaşılan sohbet</div>
      {!data.m.length && <div className="m-note" role="status">Bu sohbette mesaj yok.</div>}
      <div className="m-col">{data.m.map((x, i) => x.r === "u" ? <div key={i} className="m-u">{x.x}</div> : <div key={i} className="m-a m-reply"><Markdown text={x.x} /></div>)}</div>
    </div></div>
  );
}
