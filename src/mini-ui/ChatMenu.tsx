import { useState } from "react";
import { ChevronRight, Pencil, Pin, PinOff, Plus, Share, Trash2, Layers } from "lucide-react";
import { Modal, Pop } from "./ui";
import { addProject, deleteChat, renameChat, setProject, togglePin, useStore, type Chat } from "./store";

function PromptModal({ title, value, cta, onOk, onClose }: { title: string; value: string; cta: string; onOk: (v: string) => void; onClose: () => void }) {
  const [v, setV] = useState(value);
  return (
    <Modal title={title} onClose={onClose} width={380}>
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        <input className="m-input" autoFocus value={v} aria-label={title} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { onOk(v); onClose(); } }} />
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button className="m-light" onClick={onClose}>Vazgeç</button>
          <button className="m-dark" onClick={() => { onOk(v); onClose(); }}>{cta}</button>
        </div>
      </div>
    </Modal>
  );
}

export function ChatMenu({ chat, onClose, onShare, onDeleted, style }: { chat: Chat; onClose: () => void; onShare: () => void; onDeleted?: () => void; style?: React.CSSProperties }) {
  const { projects } = useStore();
  const [sub, setSub] = useState(false);
  const [dlg, setDlg] = useState<null | "rename" | "project" | "delete">(null);
  if (dlg === "rename") return <PromptModal title="Yeniden adlandır" value={chat.title} cta="Kaydet" onOk={(v) => renameChat(chat.id, v)} onClose={onClose} />;
  if (dlg === "project") return <PromptModal title="Yeni proje" value="" cta="Oluştur" onOk={(v) => { const p = addProject(v); setProject(chat.id, p.id); }} onClose={onClose} />;
  if (dlg === "delete")
    return (
      <Modal bare onClose={onClose} width={320}>
        <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
          <b style={{ fontWeight: 500 }}>Sohbet silinsin mi?</b>
          <div style={{ color: "var(--muted)", fontSize: 12.5 }}>Bu sohbeti silmek istediğinizden emin misiniz?</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
            <button className="m-light" onClick={onClose}>İptal</button>
            <button className="m-light" style={{ color: "var(--danger)", border: "1px solid var(--danger)", background: "none" }} onClick={() => { deleteChat(chat.id); onClose(); onDeleted?.(); }}>Sil</button>
          </div>
        </div>
      </Modal>
    );
  return (
    <Pop onClose={onClose} style={{ width: 210, ...style }}>
      <button className="m-mi" onClick={() => { togglePin(chat.id); onClose(); }}>{chat.pinned ? <PinOff className="m-ic" /> : <Pin className="m-ic" />}{chat.pinned ? "Sabitlemeyi kaldır" : "Sabitle"}</button>
      <button className="m-mi" onClick={() => setDlg("rename")}><Pencil className="m-ic" />Yeniden adlandır</button>
      <div style={{ position: "relative" }}>
        <button className={`m-mi ${sub ? "hl" : ""}`} onClick={() => setSub(!sub)}><Layers className="m-ic" />Projeye ekle<ChevronRight className="m-ic chev" /></button>
        {sub && (
          <div className="m-pop" style={{ left: "102%", top: 0, width: 220 }}>
            {projects.map((p) => <button key={p.id} className="m-mi" onClick={() => { setProject(chat.id, chat.project === p.id ? null : p.id); onClose(); }}>{p.name}{chat.project === p.id ? " ✓" : ""}</button>)}
            <button className="m-mi" onClick={() => setDlg("project")}><Plus className="m-ic" />Yeni proje</button>
            {projects.length === 0 && <div className="m-note">Henüz proje yok</div>}
          </div>
        )}
      </div>
      <button className="m-mi" onClick={() => { onClose(); onShare(); }}><Share className="m-ic" />Sohbeti paylaş</button>
      <div className="m-hr" />
      <button className="m-mi danger" onClick={() => setDlg("delete")}><Trash2 className="m-ic" />Sil</button>
    </Pop>
  );
}
