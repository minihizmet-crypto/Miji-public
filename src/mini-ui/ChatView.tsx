import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Check, ChevronDown, ChevronRight, Copy, FileText, Globe, Pencil, RefreshCw, Share, SquareTerminal, ThumbsDown, ThumbsUp, Volume2, X } from "lucide-react";
import Composer from "./Composer";
import { ChatMenu } from "./ChatMenu";
import { Markdown } from "./ui";
import { ago, extractArtifacts, MODELS, patchMsg, setProject, useStore, type Artifact, type ChatMsg, type ToolRun } from "./store";
import { editAndResend, retry, send, useBusy } from "./chat";
import { ShareDialog } from "./Share";
import { ArtifactModal } from "./Artifacts";
import { speak } from "./VoiceMode";
import { useMini } from "./ctx";

function Tools({ tools }: { tools: ToolRun[] }) {
  return (
    <>
      {tools.map((t, i) => (
        <details key={i} className="m-src">
          <summary><ChevronRight className="m-ic" style={{ width: 12, height: 12 }} /><Globe className="m-ic" style={{ width: 13, height: 13 }} />{t.name}{t.detail ? `: ${t.detail}` : ""}</summary>
          {t.sources?.map((s, j) => <a key={j} href={s.url} target="_blank" rel="noreferrer noopener">{s.title}<small>{s.source}</small></a>)}
        </details>
      ))}
    </>
  );
}

export function TermBlock({ run }: { run: ToolRun }) {
  const label = run.running ? "Komut çalışıyor…" : "Bir komut çalıştırdı";
  const bad = !run.running && (run.exit !== 0 || !!run.err);
  return (
    <details className="m-src m-term" open={run.running || undefined}>
      <summary><ChevronRight className="m-ic" style={{ width: 12, height: 12 }} /><SquareTerminal className="m-ic" style={{ width: 13, height: 13 }} />{label}{run.where === "tarayici" ? " · tarayıcıda" : ""}</summary>
      <div className="m-termbox">
        <div className="m-termlab">{run.lang}</div>
        <pre className="m-termcode"><code>{run.code}</code></pre>
        {!run.running && <>
          <div className="m-termlab">Çıktı{typeof run.exit === "number" ? ` · çıkış kodu ${run.exit}` : ""}</div>
          <pre className={`m-termout ${bad ? "bad" : ""}`}>{[run.out, run.err].filter(Boolean).join("\n") || "(çıktı yok)"}</pre>
        </>}
      </div>
    </details>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return <button className="m-btn-ic" aria-label="Kopyala" style={{ width: 26, height: 26 }} onClick={() => { navigator.clipboard?.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200); }}>{ok ? <Check className="m-ic" style={{ width: 14, height: 14 }} /> : <Copy className="m-ic" style={{ width: 14, height: 14 }} />}</button>;
}

function UserMsg({ chatId, m, disabled }: { chatId: string; m: ChatMsg; disabled: boolean }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(m.text);
  if (edit)
    return (
      <div className="m-edit">
        <textarea autoFocus aria-label="Mesajı düzenle" value={v} onChange={(e) => setV(e.target.value)} />
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button className="m-light" onClick={() => { setEdit(false); setV(m.text); }}>İptal</button>
          <button className="m-dark" disabled={!v.trim()} onClick={() => { setEdit(false); editAndResend(chatId, m.id, v); }}>Kaydet ve gönder</button>
        </div>
      </div>
    );
  return (
    <div style={{ display: "contents" }}>
      <div className="m-u">
        {m.attachments?.map((a, i) => <div key={i} style={{ marginBottom: 6 }}>{a.kind === "image" ? <img src={a.data} alt={a.name} style={{ maxWidth: 220, borderRadius: 10 }} /> : <span className="m-file"><FileText className="m-ic" /><span>{a.name}</span></span>}</div>)}
        {m.text}
      </div>
      <div className="m-meta">{ago(m.at)}
        {!disabled && <button className="m-btn-ic" style={{ width: 22, height: 22 }} aria-label="Düzenle" onClick={() => setEdit(true)}><Pencil className="m-ic" style={{ width: 13, height: 13 }} /></button>}
        <CopyBtn text={m.text} />
      </div>
    </div>
  );
}

export default function ChatView() {
  const { id } = useParams();
  const nav = useNavigate();
  const { chats, settings } = useStore();
  const { openSettings } = useMini();
  const busy = useBusy();
  const chat = chats.find((c) => c.id === id);
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [art, setArt] = useState<Artifact | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const last = chat?.msgs[chat.msgs.length - 1]?.text;
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [chat?.msgs.length, last]);
  useEffect(() => { if (chat) document.title = `${chat.title} – Mini AI`; return () => { document.title = "Mini AI"; }; }, [chat?.title]); // eslint-disable-line
  if (!chat) return <Navigate to="/yeni" replace />;
  const model = MODELS.find((m) => m.id === settings.model)?.name;
  const running = busy === chat.id;

  return (
    <>
      <div className="m-top">
        <div className="m-tt">
          <button className="m-title" onClick={() => setMenu(!menu)} aria-haspopup="menu"><span className="m-tt-text">{chat.title}</span><ChevronDown className="m-ic" style={{ width: 13, height: 13 }} /></button>
          {menu && <ChatMenu chat={chat} onClose={() => setMenu(false)} onShare={() => setShare(true)} onDeleted={() => nav("/yeni")} style={{ left: 0, top: 36 }} />}
        </div>
        {!settings.planHidden && <div className="m-plan mid">Ücretsiz plan · <button onClick={() => openSettings("faturalandirma")}>Yükselt</button><button className="x" aria-label="Kapat" onClick={() => import("./store").then((s) => s.setSetting("planHidden", true))}><X className="m-ic" style={{ width: 12, height: 12 }} /></button></div>}
        <button className="m-share" style={{ marginLeft: "auto" }} onClick={() => setShare(true)}><Share className="m-ic" />Paylaş</button>
      </div>
      <div className="m-scroll">
        <div className="m-col">
          {chat.msgs.map((m, i) => {
            if (m.role === "user") return <UserMsg key={m.id} chatId={chat.id} m={m} disabled={!!running} />;
            const isLast = i === chat.msgs.length - 1;
            const arts = settings.showArtifacts && m.text && !(running && isLast) ? extractArtifacts(chat, m) : [];
            return (
              <div key={m.id}>
                {m.tools && <Tools tools={m.tools} />}
                {m.segs
                  ? m.segs.map((g, k) => g.run ? <TermBlock key={k} run={g.run} /> : <div key={k} className="m-a m-reply"><Markdown text={g.text || ""} /></div>)
                  : <div className="m-a m-reply">{m.text ? <Markdown text={m.text} /> : <span className="m-src" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><span className="m-think"><i /><i /><i /></span>{m.status}</span>}</div>}
                {m.segs && running && isLast && <span className="m-src" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><span className="m-think"><i /><i /><i /></span>{m.status}</span>}
                {arts.map((a) => <button key={a.id} className="m-art" onClick={() => setArt(a)}><FileText className="m-ic" />{a.title}<small style={{ color: "var(--muted)" }}>{a.lang} · aç</small></button>)}
                {(m.text || m.segs) && !(running && isLast) && (
                  <div className="m-acts">
                    <CopyBtn text={m.text} />
                    <button className="m-btn-ic" aria-label="Sesli oku" onClick={() => speak(m.text)}><Volume2 className="m-ic" style={{ width: 14, height: 14 }} /></button>
                    <button className={`m-btn-ic m-fb ${m.fb === "up" ? "on" : ""}`} aria-label="Beğen" aria-pressed={m.fb === "up"} onClick={() => patchMsg(chat.id, m.id, (x) => ({ ...x, fb: x.fb === "up" ? undefined : "up" }))}><ThumbsUp className="m-ic" style={{ width: 14, height: 14 }} /></button>
                    <button className={`m-btn-ic m-fb ${m.fb === "down" ? "on" : ""}`} aria-label="Beğenme" aria-pressed={m.fb === "down"} onClick={() => patchMsg(chat.id, m.id, (x) => ({ ...x, fb: x.fb === "down" ? undefined : "down" }))}><ThumbsDown className="m-ic" style={{ width: 14, height: 14 }} /></button>
                    {isLast && <button className="m-btn-ic" aria-label="Yeniden dene" onClick={() => retry(chat.id)}><RefreshCw className="m-ic" style={{ width: 14, height: 14 }} /></button>}
                    <span>{ago(m.at)}</span>
                  </div>
                )}
              </div>
            );
          })}
          <div ref={end} />
        </div>
      </div>
      <div className="m-bottom">
        <div style={{ width: "100%", maxWidth: 680 }}>
          <Composer onSend={(t, a) => send(chat.id, t, a)} busy={!!running} placeholder="Bir mesaj yaz…" project={chat.project} onProject={(p) => setProject(chat.id, p)} onVoice={() => window.dispatchEvent(new CustomEvent("mini-voice", { detail: chat.id }))} />
        </div>
        <div className="m-foot"><span>Mini AI bir yapay zekâdır ve hata yapabilir. Lütfen yanıtları tekrar kontrol edin.</span><span>{model} · {settings.effort}</span></div>
      </div>
      {share && <ShareDialog chatId={chat.id} onClose={() => setShare(false)} />}
      {art && <ArtifactModal a={art} onClose={() => setArt(null)} />}
    </>
  );
}
