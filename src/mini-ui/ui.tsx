import { ReactNode, useEffect, useRef, Fragment } from "react";
import { X } from "lucide-react";

export const LOGO = "/mini-logo.png";

/** Dışarı tıklayınca / Esc ile kapanan açılır kutu. */
export function Pop({ onClose, children, style, className = "" }: { onClose: () => void; children: ReactNode; style?: React.CSSProperties; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (e: MouseEvent | TouchEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const t = setTimeout(() => { document.addEventListener("mousedown", down); document.addEventListener("touchstart", down); }, 0);
    document.addEventListener("keydown", key);
    return () => { clearTimeout(t); document.removeEventListener("mousedown", down); document.removeEventListener("touchstart", down); document.removeEventListener("keydown", key); };
  }, [onClose]);
  return <div ref={ref} className={`m-pop ${className}`} style={style}>{children}</div>;
}

export function Modal({ title, onClose, width = 640, children, bare }: { title?: string; onClose: () => void; width?: number; children: ReactNode; bare?: boolean }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="m-ov" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="m-modal" style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={title}>
        {!bare && (
          <div className="m-mh">
            {title}
            <button className="m-btn-ic" aria-label="Kapat" onClick={onClose}><X className="m-ic" /></button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/** Küçük, güvenli markdown çevirici (HTML enjekte etmez). */
function inline(s: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("`")) out.push(<code key={key + i}>{t.slice(1, -1)}</code>);
    else if (t.startsWith("**")) out.push(<strong key={key + i}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith("*")) out.push(<em key={key + i}>{t.slice(1, -1)}</em>);
    else { const mm = /\[([^\]]+)\]\((.+)\)/.exec(t)!; out.push(<a key={key + i} href={mm[2]} target="_blank" rel="noreferrer noopener">{mm[1]}</a>); }
    last = m.index + t.length; i++;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0, k = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (l.trim().startsWith("```")) {
      const buf: string[] = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) buf.push(lines[i++]);
      i++;
      blocks.push(<pre key={k++}><code>{buf.join("\n")}</code></pre>);
    } else if (/^\s*[-*•]\s+/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*•]\s+/, ""));
      blocks.push(<ul key={k++}>{items.map((it, j) => <li key={j}>{inline(it, `u${k}${j}`)}</li>)}</ul>);
    } else if (/^\s*\d+[.)]\s+/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ""));
      blocks.push(<ol key={k++}>{items.map((it, j) => <li key={j}>{inline(it, `o${k}${j}`)}</li>)}</ol>);
    } else if (/^#{1,4}\s+/.test(l)) {
      blocks.push(<p key={k++}><strong>{inline(l.replace(/^#{1,4}\s+/, ""), `h${k}`)}</strong></p>); i++;
    } else if (!l.trim()) { i++; }
    else {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim() && !/^(\s*[-*•]\s+|\s*\d+[.)]\s+|#{1,4}\s+|```)/.test(lines[i])) buf.push(lines[i++]);
      blocks.push(<p key={k++}>{buf.map((b, j) => <Fragment key={j}>{j > 0 && <br />}{inline(b, `p${k}${j}`)}</Fragment>)}</p>);
    }
  }
  return <>{blocks}</>;
}
