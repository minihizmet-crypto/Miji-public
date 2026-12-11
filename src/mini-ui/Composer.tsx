import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, AudioLines, Camera, Check, ChevronDown, ChevronRight, FileText, Globe, Image as ImageIcon, Layers, Mic, Paperclip, Palette, Plug, Plus, Sparkles, Square, X, ExternalLink } from "lucide-react";
import { Pop } from "./ui";
import { addProject, addSkill, DESIGNS, MODELS, patchSkill, setSetting, useStore, type Attachment, type Effort } from "./store";
import { stopStreaming } from "./busy";
import { compressImage } from "./image";
import { DAILY_FREE_CREDITS, estimateMessageCredits, getDailyCredits, MAX_MESSAGE_CREDITS } from "./credits";

const EFFORTS: { v: Effort; tag?: string; warn?: string }[] = [
  { v: "Düşük" }, { v: "Orta", tag: "Önerilen" }, { v: "Yüksek" }, { v: "Ekstra yüksek" }, { v: "Maksimum", warn: "5× veya daha fazla kullanım" },
];
const TEXT_EXT = /\.(txt|md|json|csv|tsv|js|jsx|ts|tsx|py|html|css|xml|yml|yaml|sql|sh|java|c|cpp|go|rs|php|log|ini|env)$/i;
const MAX_TEXT = 200_000;

export async function readFiles(files: FileList | File[]): Promise<{ ok: Attachment[]; errors: string[] }> {
  const ok: Attachment[] = [], errors: string[] = [];
  for (const f of Array.from(files)) {
    try {
      if (f.type.startsWith("image/")) {
        if (f.size > 25_000_000) { errors.push(`${f.name}: görsel 25 MB’dan büyük`); continue; }
        const data = await compressImage(f);
        ok.push({ name: f.name, kind: "image", data, size: data.length });
      } else if (f.type.startsWith("text/") || TEXT_EXT.test(f.name) || f.type === "application/json") {
        if (f.size > MAX_TEXT) { errors.push(`${f.name}: dosya 200 KB’dan büyük`); continue; }
        const data = typeof (f as any).text === "function" ? await f.text() : await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(f); });
        ok.push({ name: f.name, kind: "text", data, size: f.size });
      } else errors.push(`${f.name}: bu dosya türü desteklenmiyor (görsel ve metin/kod dosyaları eklenebilir)`);
    } catch (e: any) { errors.push(`${f.name}: ${e?.message || "okunamadı"}`); }
  }
  return { ok, errors };
}

type Menu = null | "model" | "effort" | "plus" | "project" | "design" | "plugins";

export default function Composer({ onSend, busy, placeholder = "Bugün sana nasıl yardımcı olabilirim?", initial = "", autoFocus, project, onProject, onVoice, onGenerate }: {
  onSend: (t: string, a: Attachment[]) => void; busy?: boolean; placeholder?: string; initial?: string; autoFocus?: boolean;
  project?: string | null; onProject?: (id: string | null) => void; onVoice?: () => void; onGenerate?: (text: string) => void;
}) {
  const { settings, projects, skills } = useStore();
    const [text, setText] = useState(initial);
  const [menu, setMenu] = useState<Menu>(null);
  const [listening, setListening] = useState(false);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [err, setErr] = useState("");
  const [pq, setPq] = useState("");
  const [eq, setEq] = useState("");
  const [gen, setGen] = useState(false);
  const photoIn = useRef<HTMLInputElement>(null);
  const camIn = useRef<HTMLInputElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const rec = useRef<any>(null);

  useEffect(() => { setText(initial); }, [initial]);
  useEffect(() => { if (autoFocus) ta.current?.focus(); }, [autoFocus]);
  useEffect(() => { const el = ta.current; if (el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 220) + "px"; } }, [text]);

  const model = MODELS.find((m) => m.id === settings.model) || MODELS[0];
  const estimatedCost = gen
    ? MAX_MESSAGE_CREDITS
    : estimateMessageCredits(text, files, { mode: settings.mode, effort: settings.effort });
  const can = (text.trim() || files.length) && !busy;
  const submit = () => {
    if (!can) return;
    const credits = getDailyCredits();
    if (credits.balance < estimatedCost) {
      setErr(`Bu istek ${estimatedCost} kredi, mevcut bakiyen ${credits.balance}. Günlük ${DAILY_FREE_CREDITS} kredi yerel saatle gece yarısı yenilenir.`);
      return;
    }
    if (gen && onGenerate) { onGenerate(text); setGen(false); } else onSend(text, files);
    setText(""); setFiles([]); setErr("");
  };
  const close = () => setMenu(null);

  const pick = async (list: FileList | File[]) => {
    const { ok, errors } = await readFiles(list);
    setFiles((f) => [...f, ...ok]);
    setErr(errors.join(" · "));
  };

  const toggleMic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setErr("Bu tarayıcı sesle yazmayı desteklemiyor (Chrome öner)."); return; }
    if (listening) { rec.current?.stop(); return; }
    const r = new SR();
    r.lang = settings.lang === "tr" ? "tr-TR" : settings.lang;
    r.interimResults = false;
    r.onresult = (e: any) => setText((t) => (t ? t + " " : "") + Array.from(e.results).map((x: any) => x[0].transcript).join(" "));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r; setListening(true); r.start();
  };

  const plugged = skills.filter((s) => s.name.toLowerCase().includes(eq.toLowerCase()));
  const projList = projects.filter((p) => p.name.toLowerCase().includes(pq.toLowerCase()));
  const sub = { left: "102%", bottom: 0, width: 250 } as const;

  return (
    <div className="m-comp"
      onDragOver={(e) => { if (settings.uploads) e.preventDefault(); }}
      onDrop={(e) => { if (settings.uploads && e.dataTransfer.files.length) { e.preventDefault(); pick(e.dataTransfer.files); } }}
      onPaste={(e) => { if (settings.uploads && e.clipboardData.files.length) { e.preventDefault(); pick(e.clipboardData.files); } }}>
      {files.length > 0 && (
        <div className="m-files">
          {files.map((f, i) => (
            <span key={i} className="m-file">{f.kind === "image" ? <img src={f.data} alt="" /> : <FileText className="m-ic" />}<span>{f.name}</span>
              <button aria-label={`${f.name} kaldır`} onClick={() => setFiles(files.filter((_, j) => j !== i))}><X className="m-ic" style={{ width: 12, height: 12 }} /></button></span>
          ))}
        </div>
      )}
      <textarea ref={ta} rows={1} value={listening ? "" : text} placeholder={listening ? "Dinliyor…" : gen ? "Oluşturmak istediğin görseli anlat…" : settings.mode === "agent" ? "Mini’ye bir görev ver… (ör: bir klasör oluştur ve dosya yaz)" : placeholder} aria-label="Mesaj"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) { e.preventDefault(); submit(); } }} />
      {err && <div className="m-note" role="alert" style={{ color: "var(--danger)", padding: "2px 6px" }}>{err}</div>}
      {project && <div className="m-note" style={{ padding: "0 6px 4px" }}>Proje: {projects.find((p) => p.id === project)?.name}</div>}
      <input ref={fileIn} type="file" hidden multiple accept="image/*,text/*,.json,.csv,.md,.js,.jsx,.ts,.tsx,.py,.html,.css,.xml,.yml,.yaml,.sql,.sh" data-testid="file-input"
        onChange={(e) => { if (e.target.files) pick(e.target.files); e.target.value = ""; }} />
      <input ref={photoIn} type="file" hidden accept="image/*" multiple data-testid="photo-input" onChange={(e) => { if (e.target.files) pick(e.target.files); e.target.value = ""; }} />
      <input ref={camIn} type="file" hidden accept="image/*" capture="environment" data-testid="camera-input" onChange={(e) => { if (e.target.files) pick(e.target.files); e.target.value = ""; }} />
      {gen && <div className="m-note" style={{ padding: "0 6px 4px", display: "flex", alignItems: "center", gap: 6 }}><Sparkles className="m-ic" style={{ width: 13, height: 13 }} />Görüntü oluştur <button aria-label="Görüntü oluşturmayı kapat" style={{ border: 0, background: "none", color: "var(--muted)", display: "inline-flex" }} onClick={() => setGen(false)}><X className="m-ic" style={{ width: 12, height: 12 }} /></button></div>}
      <div className="m-row">
        <div style={{ position: "relative" }}>
          <button className="m-btn-ic" aria-label="Ekle" aria-haspopup="menu" onClick={() => setMenu(menu === "plus" ? null : "plus")}><Plus className="m-ic" /></button>
          {menu && ["plus", "project", "design", "plugins"].includes(menu) && (
            <Pop onClose={close} className="m-sheet" style={{ left: 0, bottom: 40, width: 250 }}>
              <button className="m-mi" disabled={!settings.uploads} onClick={() => { close(); photoIn.current?.click(); }}><ImageIcon className="m-ic" />Fotoğraflar</button>
              <button className="m-mi" disabled={!settings.uploads} onClick={() => { close(); camIn.current?.click(); }}><Camera className="m-ic" />Kamera</button>
              <button className="m-mi" disabled={!settings.uploads} onClick={() => { close(); fileIn.current?.click(); }}><Paperclip className="m-ic" />Dosya yükle veya ekle</button>
              <button className="m-mi" disabled={!onGenerate} onClick={() => { close(); setGen(true); ta.current?.focus(); }}><Sparkles className="m-ic" />Görüntü oluştur<span className="tag" style={{ marginLeft: "auto" }}>Yeni</span></button>
              <div style={{ position: "relative" }}>
                <button className={`m-mi ${menu === "project" ? "hl" : ""}`} onClick={() => setMenu(menu === "project" ? "plus" : "project")}><Layers className="m-ic" />Projeye ekle<ChevronRight className="m-ic chev" /></button>
                {menu === "project" && (
                  <div className="m-pop" style={sub}>
                    <input className="m-input" autoFocus placeholder="Proje arayın veya oluşturun" aria-label="Proje ara" value={pq} onChange={(e) => setPq(e.target.value)} />
                    {pq.trim() && !projects.some((p) => p.name.toLowerCase() === pq.trim().toLowerCase()) && (
                      <button className="m-mi" onClick={() => { const p = addProject(pq); onProject?.(p.id); setPq(""); close(); }}><Plus className="m-ic" />“{pq.trim()}” oluştur</button>
                    )}
                    {projList.map((p) => <button key={p.id} className="m-mi" onClick={() => { onProject?.(project === p.id ? null : p.id); close(); }}>{p.name}{project === p.id && <Check className="m-ic chev" />}</button>)}
                    {projects.length === 0 && !pq && <div className="m-note">Henüz proje yok</div>}
                  </div>
                )}
              </div>
              <div className="m-hr" />
              <div style={{ position: "relative" }}>
                <button className={`m-mi ${menu === "design" ? "hl" : ""}`} onClick={() => setMenu(menu === "design" ? "plus" : "design")}><Palette className="m-ic" />Tasarım sistemi<ChevronRight className="m-ic chev" /></button>
                {menu === "design" && (
                  <div className="m-pop" style={sub}>
                    {DESIGNS.map((d) => <button key={d.id} className="m-mi" onClick={() => { setSetting("design", d.id); close(); }}>{d.name}{settings.design === d.id && <Check className="m-ic chev" />}</button>)}
                  </div>
                )}
              </div>
              <div style={{ position: "relative" }}>
                <button className={`m-mi ${menu === "plugins" ? "hl" : ""}`} onClick={() => setMenu(menu === "plugins" ? "plus" : "plugins")}><Plug className="m-ic" />Eklentiler<ChevronRight className="m-ic chev" /></button>
                {menu === "plugins" && (
                  <div className="m-pop" style={{ ...sub, width: 270 }}>
                    <input className="m-input" autoFocus placeholder="Eklenti arayın" aria-label="Eklenti ara" value={eq} onChange={(e) => setEq(e.target.value)} />
                    {"komut çalıştırıcı".includes(eq.toLowerCase()) && <div className="m-mi"><span className="grow">Komut çalıştırıcı</span><button className={`m-sw ${settings.runCommands ? "on" : ""}`} role="switch" aria-checked={settings.runCommands} aria-label="Komut çalıştırıcı" onClick={() => setSetting("runCommands", !settings.runCommands)} /></div>}
                    {"hava durumu".includes(eq.toLowerCase()) && <div className="m-mi"><span className="grow">Hava durumu</span><button className={`m-sw ${settings.plugWeather ? "on" : ""}`} role="switch" aria-checked={settings.plugWeather} aria-label="Hava durumu" onClick={() => setSetting("plugWeather", !settings.plugWeather)} /></div>}
                    {"sayfa okuyucu".includes(eq.toLowerCase()) && <div className="m-mi"><span className="grow">Sayfa okuyucu</span><button className={`m-sw ${settings.plugPages ? "on" : ""}`} role="switch" aria-checked={settings.plugPages} aria-label="Sayfa okuyucu" onClick={() => setSetting("plugPages", !settings.plugPages)} /></div>}
                    {plugged.length > 0 && <div className="m-hr" />}
                    {plugged.map((s) => <button key={s.id} className="m-mi" onClick={() => patchSkill(s.id, (x) => ({ ...x, on: !x.on }))}><FileText className="m-ic" /><span className="grow">{s.name}</span>{s.on && <Check className="m-ic" style={{ color: "var(--accent)" }} />}</button>)}
                    <div className="m-hr" />
                    <Link className="m-mi" to="/yeni/eklentiler" onClick={close} style={{ color: "inherit", textDecoration: "none" }}><span className="grow">Eklentileri yönet</span><ExternalLink className="m-ic" /></Link>
                  </div>
                )}
              </div>
              <div className="m-hr" />
              <button className="m-mi" role="menuitemcheckbox" aria-checked={settings.webSearch} onClick={() => setSetting("webSearch", !settings.webSearch)}><Globe className="m-ic" />Web araması{settings.webSearch && <Check className="m-ic chev" style={{ color: "var(--accent)" }} />}</button>
            </Pop>
          )}
        </div>
        <div className="m-seg" role="tablist">
          <button className={settings.mode === "chat" ? "on" : ""} role="tab" aria-selected={settings.mode === "chat"} onClick={() => setSetting("mode", "chat")}>Sohbet</button>
          <button className={settings.mode === "agent" ? "on" : ""} role="tab" aria-selected={settings.mode === "agent"} onClick={() => setSetting("mode", "agent")}>Ajan</button>
        </div>
        {can && <span className="m-credit-estimate" title="Tahmini ücret; kısa 5, normal 8, uzun 12, çok uzun 16, görsel 20 kredi"><Sparkles className="m-ic" /><b>{estimatedCost}</b><small>kredi</small></span>}
        <div style={{ marginLeft: "auto", position: "relative" }}>
          <button className={`m-model ${menu === "model" || menu === "effort" ? "open" : ""}`} onClick={() => setMenu(menu === "model" || menu === "effort" ? null : "model")} aria-haspopup="menu">
            {model.name} <span>{settings.effort}</span>
          </button>
          {(menu === "model" || menu === "effort") && (
            <Pop onClose={close} className="m-sheet" style={{ right: 0, bottom: 40, width: 300 }}>
              {MODELS.map((m) => (
                <button key={m.id} className="m-mi" onClick={() => { setSetting("model", m.id); close(); }}>
                  <div className="grow">{m.name}<small>{m.desc}</small></div>
                  {settings.model === m.id && <Check className="m-ic" style={{ color: "var(--accent)" }} />}
                </button>
              ))}
              <div className="m-hr" />
              <div style={{ position: "relative" }}>
                <button className={`m-mi ${menu === "effort" ? "hl" : ""}`} onClick={() => setMenu(menu === "effort" ? "model" : "effort")}>
                  Çaba <span className="chev">{settings.effort}</span><ChevronRight className="m-ic" />
                </button>
                {menu === "effort" && (
                  <div className="m-pop" style={{ right: "104%", bottom: 0, width: 250 }}>
                    <div className="m-note">Daha yüksek çaba daha kapsamlı yanıtlar sağlar, ancak daha uzun sürer ve sınırlarınızı daha hızlı tüketir.</div>
                    {EFFORTS.map((e) => (
                      <button key={e.v} className="m-mi" onClick={() => { setSetting("effort", e.v); close(); }}>
                        <span className="grow">{e.v} {e.tag && <span className="tag">{e.tag}</span>} {e.warn && <span className="tag">⚠ {e.warn}</span>}</span>
                        {settings.effort === e.v && <Check className="m-ic" style={{ color: "var(--accent)" }} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="m-hr" />
              <div className="m-note">Joy 5 ve Mini Hızlı hesabınla ücretsiz kullanılabilir.</div>
            </Pop>
          )}
        </div>
        <button className="m-btn-ic" aria-label="Sesle yaz" onClick={toggleMic} style={listening ? { color: "var(--accent)" } : undefined}>
          <Mic className="m-ic" /><ChevronDown className="m-ic" style={{ width: 10, height: 10 }} />
        </button>
        {busy ? (
          <button className="m-send stop" aria-label="Durdur" onClick={stopStreaming}><Square className="m-ic" style={{ width: 12, height: 12 }} /><span className="m-stop-lab"> Durdur</span></button>
        ) : can ? (
          <button className="m-send" aria-label={`Gönder · ${estimatedCost} kredi`} title={`Bu istek ${estimatedCost} kredi`} onClick={submit}><ArrowUp className="m-ic" /></button>
        ) : (
          <button className="m-btn-ic" aria-label="Sesli mod" onClick={() => onVoice?.()}><AudioLines className="m-ic" /></button>
        )}
      </div>
    </div>
  );
}
