// Ajanın paylaştığı dosyalar ve oluşturduğu site: Claude'daki "Yapıt" kartı + tam ekran önizleme.
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Download, ExternalLink, FileText, Globe, X } from "lucide-react";

type Shared = { name: string; size?: number; mime?: string; b64?: string; description?: string; expired?: boolean };
type Preview = { title: string; src?: string; html?: string; file?: Shared };

const fmt = (n?: number) => (!n ? "" : n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const bytesOf = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const isHtml = (f: Shared) => /\.html?$/i.test(f.name) || f.mime === "text/html";

function save(f: Shared) {
  if (!f.b64) return;
  const url = URL.createObjectURL(new Blob([bytesOf(f.b64)], { type: f.mime || "application/octet-stream" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function Card({ icon, title, sub, onClick, action }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void; action?: React.ReactNode }) {
  return (
    <div className="flex w-full max-w-md items-center gap-3 rounded-2xl border border-stone-300 bg-white p-3 dark:border-[#3a3b3e] dark:bg-[#1f1f1e]">
      <button onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">{icon}</span>
        <span className="min-w-0">
          <span className="block truncate text-[17px] text-stone-900 dark:text-[#ececec]">{title}</span>
          <span className="block truncate text-[14px] text-stone-500 dark:text-[#9aa0a6]">{sub}</span>
        </span>
      </button>
      {action}
    </div>
  );
}

export function AgentArtifacts({ events, url }: { events: any[]; url?: string }) {
  const files = useMemo(() => events.filter((e) => e?.type === "file_shared" && e.data?.name).map((e) => e.data as Shared), [events]);
  const siteUrl = url || [...events].reverse().find((e) => e?.type === "url" && e.data?.url)?.data?.url;
  const [pv, setPv] = useState<Preview | null>(null);
  if (!files.length && !siteUrl) return null;

  const host = (() => { try { return new URL(String(siteUrl)).hostname; } catch { return "Site"; } })();
  const openFile = (f: Shared) => {
    if (isHtml(f) && f.b64) setPv({ title: f.name, html: new TextDecoder().decode(bytesOf(f.b64)), file: f });
    else save(f);
  };

  return (
    <div className="flex flex-col gap-2.5">
      {siteUrl && <Card icon={<Globe size={26} />} title={host} sub="Yapıt · Canlı site" onClick={() => setPv({ title: host, src: String(siteUrl) })} />}
      {files.map((f, i) => (
        <Card
          key={i}
          icon={<FileText size={26} />}
          title={f.name}
          sub={isHtml(f) ? `Yapıt · Önizle${f.size ? " · " + fmt(f.size) : ""}` : `Dosya${f.size ? " · " + fmt(f.size) : ""}${f.expired ? " · süresi doldu" : ""}`}
          onClick={() => (f.b64 ? openFile(f) : undefined)}
          action={f.b64 ? <button onClick={() => save(f)} className="rounded-full p-2.5 text-stone-600 hover:bg-stone-100 dark:text-[#c4c7c5] dark:hover:bg-[#2e2e2c]" aria-label="İndir"><Download size={20} /></button> : undefined}
        />
      ))}
      {pv &&
        createPortal(
          <div className="fixed inset-0 z-[130] flex flex-col bg-white dark:bg-[#1b1b1a]" style={{ animation: "mini-fade .2s ease-out" }}>
            <div className="flex items-center gap-2 border-b border-stone-200 px-3 py-2.5 dark:border-[#333]">
              <button onClick={() => setPv(null)} className="rounded-full p-2 hover:bg-stone-100 dark:hover:bg-[#333]" aria-label="Kapat"><X size={22} /></button>
              <div className="min-w-0 flex-1 truncate text-[17px] font-medium text-stone-900 dark:text-[#ececec]">{pv.title}</div>
              {pv.src && <a href={pv.src} target="_blank" rel="noreferrer" className="rounded-full p-2 hover:bg-stone-100 dark:hover:bg-[#333]" aria-label="Yeni sekmede aç"><ExternalLink size={20} /></a>}
              {pv.file && <button onClick={() => save(pv.file!)} className="rounded-full p-2 hover:bg-stone-100 dark:hover:bg-[#333]" aria-label="İndir"><Download size={20} /></button>}
            </div>
            <iframe title={pv.title} src={pv.src} srcDoc={pv.html} sandbox="allow-scripts allow-forms allow-modals allow-popups" className="min-h-0 w-full flex-1 border-0 bg-white" />
          </div>,
          document.body,
        )}
    </div>
  );
}
