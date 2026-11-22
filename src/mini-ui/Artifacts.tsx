import { useState } from "react";
import { Copy, Download, Eye, Code2 } from "lucide-react";
import { Modal } from "./ui";
import { extFor, type Artifact } from "./store";

export const previewable = (a: Artifact) => ["html", "svg"].includes(a.lang);
const mime = (lang: string) => ({ html: "text/html", svg: "image/svg+xml", json: "application/json", css: "text/css", csv: "text/csv" } as Record<string, string>)[lang] || "text/plain";

export function download(name: string, code: string, lang: string) {
  const url = URL.createObjectURL(new Blob([code], { type: mime(lang) + ";charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name.includes(".") ? name : `${name}.${extFor(lang)}`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ArtifactModal({ a, onClose }: { a: Artifact; onClose: () => void }) {
  const [view, setView] = useState<"code" | "preview">(previewable(a) ? "preview" : "code");
  const [ok, setOk] = useState(false);
  const doc = a.lang === "svg" ? `<body style="margin:0;display:flex;justify-content:center">${a.code}` : a.code;
  return (
    <Modal title={a.title} onClose={onClose} width={860}>
      <div style={{ display: "flex", gap: 8, padding: "10px 16px", borderBottom: "1px solid var(--line)" }}>
        {previewable(a) && <div className="m-seg"><button className={view === "preview" ? "on" : ""} onClick={() => setView("preview")}><Eye className="m-ic" style={{ verticalAlign: "-3px" }} /> Önizleme</button><button className={view === "code" ? "on" : ""} onClick={() => setView("code")}><Code2 className="m-ic" style={{ verticalAlign: "-3px" }} /> Kod</button></div>}
        <span style={{ flex: 1 }} />
        <button className="m-light" onClick={() => { navigator.clipboard?.writeText(a.code); setOk(true); setTimeout(() => setOk(false), 1200); }}><Copy className="m-ic" style={{ verticalAlign: "-3px" }} /> {ok ? "Kopyalandı" : "Kopyala"}</button>
        <button className="m-dark" onClick={() => download(a.title, a.code, a.lang)}><Download className="m-ic" style={{ verticalAlign: "-3px" }} /> İndir</button>
      </div>
      <div style={{ padding: 16, overflow: "auto" }}>
        {view === "preview" && previewable(a)
          ? <iframe className="m-code-prev" title={a.title} sandbox="allow-scripts" srcDoc={doc} />
          : <pre style={{ margin: 0, fontSize: 12.5, whiteSpace: "pre-wrap", wordBreak: "break-word" }}><code>{a.code}</code></pre>}
      </div>
    </Modal>
  );
}
