import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { ChevronDown, Copy, Link2, Lock, RefreshCw, ThumbsDown, ThumbsUp, Volume2, X, Share, Settings } from "lucide-react";
import Composer from "./Composer";
import { ChatMenu } from "./ChatMenu";
import { Markdown, Modal, Pop } from "./ui";
import { ago, MODELS, useStore } from "./store";
import { retry, send, useBusy } from "./chat";
import { useMini } from "./ctx";

export function ShareDialog({ title, onClose }: { title: string; onClose: () => void }) {
  const { user } = useMini();
  const [copied, setCopied] = useState(false);
  return (
    <Modal title="Sohbeti paylaş" onClose={onClose} width={420}>
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12, fontSize: 13 }}>
        <div style={{ color: "var(--muted)" }}>Yalnızca şu ana kadarki mesajlar paylaşılacak.</div>
        <div style={{ display: "flex", gap: 8 }}><input className="m-input" placeholder="E-posta ile kişi ekle" aria-label="E-posta" /><button className="m-light" disabled>Davet et</button></div>
        <div style={{ color: "var(--muted)", fontSize: 12 }}>Kimler erişebilir</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Lock className="m-ic" /><span style={{ flex: 1 }}>Yalnızca davet edilen kişiler</span></div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="m-av">{(user.name || "A").slice(0, 1).toUpperCase()}</span>
          <span style={{ flex: 1 }}>{user.name} (siz)<small style={{ display: "block", color: "var(--muted)" }}>{user.email}</small></span><span style={{ color: "var(--muted)" }}>Sahip</span>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button className="m-dark" style={{ display: "inline-flex", alignItems: "center", gap: 6 }} onClick={() => { navigator.clipboard?.writeText(location.href).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            <Link2 className="m-ic" />{copied ? "Kopyalandı" : "Bağlantıyı kopyala"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default function ChatView() {
  const { id } = useParams();
  const nav = useNavigate();
  const { chats, settings } = useStore();
  const busy = useBusy();
  const chat = chats.find((c) => c.id === id);
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [plan, setPlan] = useState(true);
  const end = useRef<HTMLDivElement>(null);
  const last = chat?.msgs[chat.msgs.length - 1]?.text;
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [chat?.msgs.length, last]);
  if (!chat) return <Navigate to="/yeni" replace />;
  const model = MODELS.find((m) => m.id === settings.model)?.name;
  const running = busy === chat.id;
  const speak = (t: string) => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "tr-TR"; speechSynthesis.speak(u); } catch {} };

  return (
    <>
      <div className="m-top">
        <div style={{ position: "relative" }}>
          <button className="m-title" onClick={() => setMenu(!menu)} aria-haspopup="menu">{chat.title}<ChevronDown className="m-ic" style={{ width: 13, height: 13 }} /></button>
          {menu && <ChatMenu chat={chat} onClose={() => setMenu(false)} onShare={() => setShare(true)} onDeleted={() => nav("/yeni")} style={{ left: 0, top: 36 }} />}
        </div>
        {plan && <div className="m-plan mid">Ücretsiz plan · <button onClick={() => {}}>Yükselt</button><button className="x" aria-label="Kapat" onClick={() => setPlan(false)}><X className="m-ic" style={{ width: 12, height: 12 }} /></button></div>}
        <button className="m-share" style={{ marginLeft: "auto" }} onClick={() => setShare(true)}><Share className="m-ic" />Paylaş</button>
      </div>
      <div className="m-scroll">
        <div className="m-col">
          {chat.msgs.map((m, i) =>
            m.role === "user" ? (
              <div key={m.id} style={{ display: "contents" }}>
                <div className="m-u">{m.text}</div>
                <div className="m-meta">{ago(m.at)}<button className="m-btn-ic" style={{ width: 22, height: 22 }} aria-label="Kopyala" onClick={() => navigator.clipboard?.writeText(m.text)}><Copy className="m-ic" style={{ width: 13, height: 13 }} /></button></div>
              </div>
            ) : (
              <div key={m.id}>
                <div className="m-a m-reply">{m.text ? <Markdown text={m.text} /> : <span className="m-think"><i /><i /><i /></span>}</div>
                {m.text && !(running && i === chat.msgs.length - 1) && (
                  <div className="m-acts">
                    <button className="m-btn-ic" aria-label="Kopyala" onClick={() => navigator.clipboard?.writeText(m.text)}><Copy className="m-ic" style={{ width: 14, height: 14 }} /></button>
                    <button className="m-btn-ic" aria-label="Sesli oku" onClick={() => speak(m.text)}><Volume2 className="m-ic" style={{ width: 14, height: 14 }} /></button>
                    <button className="m-btn-ic" aria-label="Beğen"><ThumbsUp className="m-ic" style={{ width: 14, height: 14 }} /></button>
                    <button className="m-btn-ic" aria-label="Beğenme"><ThumbsDown className="m-ic" style={{ width: 14, height: 14 }} /></button>
                    {i === chat.msgs.length - 1 && <button className="m-btn-ic" aria-label="Yeniden dene" onClick={() => retry(chat.id)}><RefreshCw className="m-ic" style={{ width: 14, height: 14 }} /></button>}
                    <span>{ago(m.at)}</span>
                  </div>
                )}
              </div>
            )
          )}
          <div ref={end} />
        </div>
      </div>
      <div className="m-bottom">
        <div style={{ width: "100%", maxWidth: 680 }}><Composer onSend={(t) => send(chat.id, t)} busy={!!running} placeholder="Bir mesaj yaz…" /></div>
        <div className="m-foot"><span>Mini AI bir yapay zekâdır ve hata yapabilir. Lütfen yanıtları tekrar kontrol edin.</span><span>{model} · {settings.effort}</span></div>
      </div>
      {share && <ShareDialog title={chat.title} onClose={() => setShare(false)} />}
    </>
  );
}
