import { useEffect, useState } from "react";
import { Link2, Lock, Mail, Share2 } from "lucide-react";
import { Modal } from "./ui";
import { shareLink } from "./share";
import { useStore } from "./store";
import { useMini } from "./ctx";

export function ShareDialog({ chatId, onClose }: { chatId: string; onClose: () => void }) {
  const { user } = useMini();
  const { chats } = useStore();
  const chat = chats.find((c) => c.id === chatId);
  const [link, setLink] = useState("");
  const [mail, setMail] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (chat) shareLink(chat.title, chat.msgs).then(setLink); }, [chat?.id, chat?.msgs.length]); // eslint-disable-line
  if (!chat) return null;
  const long = link.length > 8000;
  const empty = !chat.msgs.some((m) => m.text);
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { window.prompt("Bağlantıyı kopyala:", link); } };
  return (
    <Modal title="Sohbeti paylaş" onClose={onClose} width={440}>
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12, fontSize: 13 }}>
        <div style={{ color: "var(--muted)" }}>Yalnızca şu ana kadarki mesajlar paylaşılır. Bağlantıya sahip olan herkes bu sohbeti okuyabilir.</div>
        {empty && <div role="alert" style={{ color: "var(--danger)" }}>Bu sohbette henüz mesaj yok; paylaşılacak bir şey yok.</div>}
        <div style={{ display: "flex", gap: 8 }}>
          <input className="m-input" type="email" placeholder="E-posta ile kişi ekle" aria-label="E-posta" value={mail} onChange={(e) => setMail(e.target.value)} />
          <a className="m-light" style={{ textDecoration: "none", color: "inherit", display: "inline-flex", alignItems: "center", gap: 6, pointerEvents: mail && link && !empty ? "auto" : "none", opacity: mail && link && !empty ? 1 : .5 }}
            href={`mailto:${mail}?subject=${encodeURIComponent(chat.title)}&body=${encodeURIComponent("Seninle bir Mini AI sohbeti paylaştım:\n\n" + link)}`}><Mail className="m-ic" />Davet et</a>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Lock className="m-ic" /><span>Bağlantıyı bilenler (salt okunur)</span></div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="m-av">{(user.name || "A").slice(0, 1).toUpperCase()}</span>
          <span style={{ flex: 1 }}>{user.name} (siz){user.email && <small style={{ display: "block", color: "var(--muted)" }}>{user.email}</small>}</span><span style={{ color: "var(--muted)" }}>Sahip</span>
        </div>
        {long && <div className="m-note" style={{ padding: 0, color: "var(--danger)" }}>Sohbet çok uzun; bağlantı bazı uygulamalarda kesilebilir.</div>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          {typeof navigator !== "undefined" && (navigator as any).share && <button className="m-light" disabled={!link || empty} onClick={() => (navigator as any).share({ title: chat.title, url: link }).catch(() => {})}><Share2 className="m-ic" style={{ verticalAlign: "-3px" }} /> Paylaş…</button>}
          <button className="m-dark" disabled={!link || empty} onClick={copy}><Link2 className="m-ic" style={{ verticalAlign: "-3px" }} /> {copied ? "Kopyalandı" : "Bağlantıyı kopyala"}</button>
        </div>
      </div>
    </Modal>
  );
}
