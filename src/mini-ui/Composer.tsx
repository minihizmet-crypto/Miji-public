import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUp, AudioLines, Check, ChevronDown, ChevronRight, Mic, Plus, Square } from "lucide-react";
import { Pop } from "./ui";
import { MODELS, setSetting, useStore, type Effort } from "./store";
import { stopStreaming } from "./chat";

const EFFORTS: { v: Effort; tag?: string; warn?: string }[] = [
  { v: "Düşük" }, { v: "Orta", tag: "Önerilen" }, { v: "Yüksek" }, { v: "Ekstra yüksek" }, { v: "Maksimum", warn: "5× veya daha fazla kullanım" },
];

export default function Composer({ onSend, busy, placeholder = "Bugün sana nasıl yardımcı olabilirim?", initial = "", autoFocus }: { onSend: (t: string) => void; busy?: boolean; placeholder?: string; initial?: string; autoFocus?: boolean }) {
  const { settings } = useStore();
  const nav = useNavigate();
  const [text, setText] = useState(initial);
  const [menu, setMenu] = useState<null | "model" | "effort">(null);
  const [listening, setListening] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const rec = useRef<any>(null);

  useEffect(() => { setText(initial); }, [initial]);
  useEffect(() => { if (autoFocus) ta.current?.focus(); }, [autoFocus]);
  useEffect(() => { const el = ta.current; if (el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 220) + "px"; } }, [text]);

  const model = MODELS.find((m) => m.id === settings.model) || MODELS[0];
  const submit = () => { if (!text.trim() || busy) return; onSend(text); setText(""); };

  const toggleMic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert("Bu tarayıcı sesle yazmayı desteklemiyor."); return; }
    if (listening) { rec.current?.stop(); return; }
    const r = new SR();
    r.lang = settings.lang === "tr" ? "tr-TR" : settings.lang;
    r.interimResults = false;
    r.onresult = (e: any) => setText((t) => (t ? t + " " : "") + Array.from(e.results).map((x: any) => x[0].transcript).join(" "));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r; setListening(true); r.start();
  };

  return (
    <div className="m-comp">
      <textarea ref={ta} rows={1} value={listening ? "" : text} placeholder={listening ? "Dinliyor…" : placeholder} aria-label="Mesaj"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) { e.preventDefault(); submit(); } }} />
      <div className="m-row">
        <button className="m-btn-ic" aria-label="Ekle" title="Dosya ekleme yakında"><Plus className="m-ic" /></button>
        <div className="m-seg" role="tablist">
          <button className="on" role="tab" aria-selected="true">Sohbet</button>
          <button role="tab" aria-selected="false" onClick={() => nav("/agent")}>Ajan</button>
        </div>
        <div style={{ marginLeft: "auto", position: "relative" }}>
          <button className={`m-model ${menu ? "open" : ""}`} onClick={() => setMenu(menu ? null : "model")} aria-haspopup="menu">
            {model.name} <span>{settings.effort}</span>
          </button>
          {menu && (
            <Pop onClose={() => setMenu(null)} style={{ right: 0, bottom: 40, width: 300 }}>
              {MODELS.map((m) => (
                <button key={m.id} className="m-mi" onClick={() => { setSetting("model", m.id); setMenu(null); }}>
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
                      <button key={e.v} className="m-mi" onClick={() => { setSetting("effort", e.v); setMenu(null); }}>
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
        <button className={`m-btn-ic ${listening ? "on" : ""}`} aria-label="Sesle yaz" onClick={toggleMic} style={listening ? { color: "var(--accent)" } : undefined}>
          <Mic className="m-ic" /><ChevronDown className="m-ic" style={{ width: 10, height: 10 }} />
        </button>
        {busy ? (
          <button className="m-send stop" onClick={stopStreaming}><Square className="m-ic" style={{ width: 12, height: 12 }} /> Durdur</button>
        ) : text.trim() ? (
          <button className="m-send" aria-label="Gönder" onClick={submit}><ArrowUp className="m-ic" /></button>
        ) : (
          <button className="m-btn-ic" aria-label="Sesli mod" title="Sesli mod yakında"><AudioLines className="m-ic" /></button>
        )}
      </div>
    </div>
  );
}
