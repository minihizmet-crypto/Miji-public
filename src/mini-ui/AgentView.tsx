import { useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, Download, ExternalLink, FilePen, Wrench, Play, SkipForward, Eye } from "lucide-react";
import { buildAgentPhases } from "@/lib/agentEvents";
import { stripInternalText } from "@/lib/cleanText";
import { Markdown } from "./ui";
import { TermBlock } from "./TermBlock";
import { ArtifactModal, download } from "./Artifacts";
import { approveAgent } from "./agent";
import type { Artifact, ChatMsg } from "./store";

const b64ToBlob = (b64: string) => { const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a]); };

function useSlow(on: boolean, ms = 12000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { setSlow(false); if (!on) return; const t = setTimeout(() => setSlow(true), ms); return () => clearTimeout(t); }, [on, ms]);
  return slow;
}

function Dots({ label }: { label?: string }) {
  return <span className="m-src" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><span className="m-think"><i /><i /><i /></span>{label}</span>;
}

/** Ajan modundaki bir yanıtı çizer: [çalışma adımları] → mesaj → … → sonuç düğmeleri. */
export function AgentView({ chatId, m, running }: { chatId: string; m: ChatMsg; running: boolean }) {
  const { phases } = useMemo(() => buildAgentPhases(m.events || []), [m.events]);
  const [art, setArt] = useState<Artifact | null>(null);
  const meta = m.agentMeta;
  const slow = useSlow(running && !phases.some((p) => p.trace.length || p.message));
  const approveCard = m.pending && m.pending.length > 0 && (
    <div className="m-approve" role="group" aria-label="Komut onayı">
      <div style={{ fontWeight: 500, marginBottom: 6 }}>Komutu çalıştırmak için onay gerekiyor</div>
      {m.pending.map((p, i) => <pre key={i} className="m-termcode"><code>{String(p.args?.command ?? p.args?.cmd ?? JSON.stringify(p.args))}</code></pre>)}
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button className="m-dark" onClick={() => approveAgent(chatId, m.id, true)}><Play className="m-ic" style={{ verticalAlign: "-3px" }} /> Çalıştır</button>
        <button className="m-light" onClick={() => approveAgent(chatId, m.id, false)}><SkipForward className="m-ic" style={{ verticalAlign: "-3px" }} /> Atla</button>
      </div>
    </div>
  );
  return (
    <div className="m-agent">
      {phases.map((ph, i) => (
        <div key={i}>
          {ph.trace.map((n, j) => {
            if (n.command) return <TermBlock key={j} run={{ name: "Bir komut çalıştırdı", kind: "term", lang: "bash", code: n.command, out: n.output ?? "", exit: n.exitCode ?? (n.status === "failed" ? 1 : 0), running: n.status === "running", where: "sandbox" }} />;
            if (n.diffFile) {
              const code = (n.diffRows || []).map((r) => r.text).join("\n") || n.codeSnippet || "";
              return (
                <details key={j} className="m-src m-term">
                  <summary><ChevronRight className="m-ic" style={{ width: 12, height: 12 }} /><FilePen className="m-ic" style={{ width: 13, height: 13 }} />{n.primary || "Dosya"}: {n.diffFile}{n.add ? ` · +${n.add}` : ""}{n.del ? ` −${n.del}` : ""}</summary>
                  {code && <div className="m-termbox"><pre className="m-termcode"><code>{code.slice(0, 6000)}</code></pre></div>}
                </details>
              );
            }
            return <div key={j} className={`m-src m-step ${n.status === "failed" ? "bad" : ""}`}><Wrench className="m-ic" style={{ width: 13, height: 13 }} /> {n.primary}{n.secondary ? ` · ${n.secondary}` : ""}</div>;
          })}
          {ph.message && <div className="m-a m-reply"><Markdown text={stripInternalText(ph.message)} /></div>}
          {ph.working && running && <Dots label={m.status || "Ajan çalışıyor…"} />}
        </div>
      ))}
      {!phases.length && running && <Dots label={m.status || "Ajan başlıyor…"} />}
      {slow && <div className="m-note" role="status" style={{ padding: "4px 0" }}>Sandbox hazırlanıyor; ilk çalıştırma 30–60 saniye sürebilir. Durdur ile iptal edebilirsin.</div>}
      {approveCard}
      {(meta?.url || meta?.siteHtml || meta?.fileName) && !running && (
        <div style={{ margin: "8px 0" }}>
          {meta.url && <a className="m-art" href={meta.url} target="_blank" rel="noreferrer noopener" style={{ color: "inherit", textDecoration: "none" }}><ExternalLink className="m-ic" />Sonucu aç<small style={{ color: "var(--muted)" }}>{new URL(meta.url, location.href).hostname}</small></a>}
          {meta.siteHtml && <button className="m-art" onClick={() => setArt({ id: m.id + "-site", chatId, chatTitle: "Ajan", title: "site.html", lang: "html", code: meta.siteHtml!, at: m.at })}><Eye className="m-ic" />Siteyi önizle</button>}
          {meta.fileName && meta.fileBase64 && <button className="m-art" onClick={() => { const u = URL.createObjectURL(b64ToBlob(meta.fileBase64!)); const a = document.createElement("a"); a.href = u; a.download = meta.fileName!; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }}><Download className="m-ic" />{meta.fileName}</button>}
        </div>
      )}
      {art && <ArtifactModal a={art} onClose={() => setArt(null)} />}
    </div>
  );
}
