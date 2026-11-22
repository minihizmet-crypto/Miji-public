import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { LOGO } from "./ui";
import { getState } from "./store";
import { send, stopStreaming } from "./chat";

type Phase = "dinliyor" | "dusunuyor" | "konusuyor" | "hata";
const strip = (t: string) => t.replace(/```[\s\S]*?```/g, " kod bloğu ").replace(/[*_`#>]/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

export function speak(text: string, onEnd?: () => void) {
  try {
    const { settings } = getState();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(strip(text).slice(0, 4000));
    u.lang = settings.lang === "tr" ? "tr-TR" : settings.lang;
    u.rate = settings.voiceRate || 1;
    const v = settings.voiceName && speechSynthesis.getVoices().find((x) => x.name === settings.voiceName);
    if (v) u.voice = v;
    u.onend = () => onEnd?.();
    u.onerror = () => onEnd?.();
    speechSynthesis.speak(u);
  } catch { onEnd?.(); }
}

/** Sesli mod: dinle → yanıtla → sesli oku → tekrar dinle. */
export default function VoiceMode({ ensureChat, onClose }: { ensureChat: () => string; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("dinliyor");
  const [heard, setHeard] = useState("");
  const [msg, setMsg] = useState("");
  const alive = useRef(true);
  const rec = useRef<any>(null);
  const SR = typeof window !== "undefined" ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;

  const listen = useCallback(() => {
    if (!alive.current || !SR) return;
    const { settings } = getState();
    const r = new SR();
    r.lang = settings.lang === "tr" ? "tr-TR" : settings.lang;
    r.interimResults = false;
    let got = false;
    r.onresult = async (e: any) => {
      got = true;
      const said = Array.from(e.results).map((x: any) => x[0].transcript).join(" ").trim();
      if (!said || !alive.current) return;
      setHeard(said); setPhase("dusunuyor");
      const reply = await send(ensureChat(), said);
      if (!alive.current) return;
      if (!reply) { setPhase("dinliyor"); listen(); return; }
      setPhase("konusuyor");
      speak(reply, () => { if (alive.current) { setPhase("dinliyor"); listen(); } });
    };
    r.onerror = (e: any) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { setPhase("hata"); setMsg("Mikrofon izni verilmedi."); } };
    r.onend = () => { if (!got && alive.current && phaseRef.current === "dinliyor") setTimeout(listen, 300); };
    rec.current = r;
    try { r.start(); } catch {}
  }, [SR, ensureChat]);

  const phaseRef = useRef<Phase>("dinliyor");
  phaseRef.current = phase;

  useEffect(() => {
    alive.current = true;
    if (!SR) { setPhase("hata"); setMsg("Bu tarayıcı sesli modu desteklemiyor. Chrome veya Edge kullan."); }
    else listen();
    return () => { alive.current = false; try { rec.current?.abort(); } catch {} try { speechSynthesis.cancel(); } catch {} };
  }, []); // eslint-disable-line

  const label = { dinliyor: "Dinliyorum…", dusunuyor: "Düşünüyorum…", konusuyor: "Konuşuyorum…", hata: msg }[phase];
  return (
    <div className="m-voice" role="dialog" aria-label="Sesli mod">
      <button className="m-btn-ic" aria-label="Sesli modu kapat" style={{ position: "absolute", top: 14, right: 14 }} onClick={() => { stopStreaming(); onClose(); }}><X className="m-ic" /></button>
      <img src={LOGO} alt="" className={`m-orb ${phase === "dinliyor" ? "listen" : phase === "konusuyor" ? "speak" : ""}`} />
      <div className="m-serif" style={{ fontSize: 24 }}>{label}</div>
      {heard && <div style={{ color: "var(--muted)", maxWidth: 420 }}>“{heard}”</div>}
      <button className="m-light" onClick={() => { stopStreaming(); onClose(); }}>Bitir</button>
    </div>
  );
}
