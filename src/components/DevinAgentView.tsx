// ============================================================================
// src/components/DevinAgentView.tsx
// Ajan olaylarını Claude uygulaması tarzında gösterir: tek satır araç özeti
// (çalışırken turuncu noktalar) → dokununca "Özet" alt sayfası → adıma dokununca
// "İstek / Yanıt" ayrıntısı. Masaüstü ekran görüntüsü de burada görünür.
// Dönüştürücü: src/lib/agentEvents.tsx → buildAgentPhases.
// ============================================================================
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ChevronRight, FilePen, Monitor, SquareTerminal, Wrench, X } from "lucide-react";
import { BashTool } from "@/components/ui/bash-tool";
import { buildAgentPhases } from "@/lib/agentEvents";
import { FileDiff, type TraceNode } from "@/components/ui/ai-agent-response";
import { FadeText } from "@/components/FadeText";
import { AgentArtifacts } from "@/components/AgentArtifacts";
import AgentTransparency from "@/components/AgentTransparency";
import { AgentMap } from "@/components/AgentMap";
import { stripInternalText } from "@/lib/cleanText";
import type { Msg } from "../types";

type Props = {
  msg: Msg;
  /** Kullanıcı komutu onaylarsa/atlar ise çağrılır */
  onApprove?: (approved: boolean) => void;
  /** Mesaj şu an akıyorsa, ilk olay gelmeden de "Çalışıyor" göster */
  streaming?: boolean;
};

const isTool = (n: TraceNode) => n.type === "tool" || n.type === "terminal" || n.type === "diffs" || n.status === "failed";

function iconFor(n: TraceNode): any {
  if (n.icon) return n.icon;
  if (n.command) return SquareTerminal;
  if (n.diffFile) return FilePen;
  return Wrench;
}

function Dots() {
  return (
    <span className="flex h-[18px] w-[18px] items-center justify-center gap-[2px]" aria-label="Çalışıyor">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-[3.5px] w-[3.5px] rounded-full bg-[#d97757]"
          style={{ animation: "mini-dot 1.2s ease-in-out infinite", animationDelay: `${i * 0.18}s` }}
        />
      ))}
    </span>
  );
}

/** Komut satırını renklendirir: komut adı kehribar, tırnaklı metin yeşil. */
function Cmd({ text }: { text: string }) {
  const parts = text.split(/("[^"]*"|'[^']*'|&&|\|\||[|;])/g);
  let expectCmd = true;
  return (
    <>
      {parts.map((p, i) => {
        if (!p) return null;
        if (/^["']/.test(p)) {
          expectCmd = false;
          return <span key={i} className="text-green-700 dark:text-green-400">{p}</span>;
        }
        if (/^(&&|\|\||[|;])$/.test(p)) {
          expectCmd = true;
          return <span key={i}>{p}</span>;
        }
        if (expectCmd) {
          const m = p.match(/^(\s*)(\S+)([\s\S]*)$/);
          if (m) {
            expectCmd = false;
            return (
              <span key={i}>
                {m[1]}
                <span className="text-amber-700 dark:text-amber-400">{m[2]}</span>
                {m[3]}
              </span>
            );
          }
        }
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

function ToolRow({ label, hint, running, Icon, onClick }: { label: string; hint?: string; running: boolean; Icon: any; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex w-fit max-w-full items-center gap-2.5 rounded-lg py-1 text-left text-[15px] text-stone-500 transition hover:text-stone-800 dark:text-[#9aa0a6] dark:hover:text-[#e8eaed]"
    >
      <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center">{running ? <Dots /> : <Icon size={17} />}</span>
      <span className="min-w-0 truncate">
        {label}
        {hint && <span className="ml-1.5 font-mono text-[12.5px] opacity-70">{hint}</span>}
      </span>
      <ChevronRight size={15} className="shrink-0 opacity-70" />
    </button>
  );
}

function Box({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-h-[38vh] overflow-auto rounded-2xl border border-stone-300 bg-white p-3.5 font-mono text-[14px] leading-relaxed text-stone-800 dark:border-[#3a3b3e] dark:bg-[#1b1b1a] dark:text-[#e3e3e3]">
      <div className="whitespace-pre-wrap break-words">{children}</div>
    </div>
  );
}

function Detail({ node, live }: { node: TraceNode; live: boolean }) {
  const request = node.command ?? node.diffFile ?? node.secondary ?? node.primary ?? "";
  const custom = !node.command && typeof node.renderContent === "function" ? node.renderContent() : null;
  const outText =
    node.output !== undefined
      ? node.output || "(çıktı yok)"
      : node.details?.length
        ? node.details.map((d) => d.text).join("\n")
        : "";
  return (
    <div className="flex flex-col gap-5 px-5 pb-8">
      <div>
        <div className="mb-2 text-[15px] text-stone-400">İstek</div>
        <Box>{node.command ? <Cmd text={node.command} /> : request}</Box>
      </div>
      <div>
        <div className="mb-2 text-[15px] text-stone-400">Yanıt</div>
        {custom ? (
          <div>{custom}</div>
        ) : node.diffRows?.length ? (
          <FileDiff file={node.diffFile || "dosya"} rows={node.diffRows} />
        ) : outText ? (
          <Box>{outText}</Box>
        ) : (
          <Box>{live ? "Çalışıyor…" : "Tamamlandı"}</Box>
        )}
      </div>
    </div>
  );
}

function Sheet({ nodes, selected, setSelected, onClose, finished }: { nodes: TraceNode[]; selected: number | null; setSelected: (i: number | null) => void; onClose: () => void; finished: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const node = selected != null ? nodes[selected] : null;
  const title = node ? node.primary || node.toolName || "Adım" : "Özet";

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end justify-center" style={{ animation: "mini-fade .2s ease-out" }}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-[28px] bg-white text-stone-900 shadow-2xl dark:bg-[#262624] dark:text-[#ececec]"
        style={{ animation: "mini-sheet-up .28s cubic-bezier(.2,.8,.2,1)" }}
        role="dialog"
        aria-label={title}
      >
        <div className="mx-auto mt-3 h-1.5 w-11 rounded-full bg-stone-300 dark:bg-[#4a4a48]" />
        <div className="flex items-center gap-3 px-5 pb-4 pt-5">
          <button onClick={() => (node ? setSelected(null) : onClose())} className="rounded-full p-1.5 hover:bg-stone-100 dark:hover:bg-[#333]" aria-label={node ? "Geri" : "Kapat"}>
            {node ? <ArrowLeft size={24} /> : <X size={24} />}
          </button>
          <div className="min-w-0 flex-1 truncate text-center text-[19px] font-medium">{title}</div>
          <span className="w-10" />
        </div>
        <div className="overflow-y-auto">
          {node ? (
            <Detail node={node} live={!finished && (node.status === "running" || node.status === "pending")} />
          ) : (
            <ul className="flex flex-col px-5 pb-8">
              {nodes.map((n, i) => {
                const Icon = iconFor(n);
                const run = !finished && (n.status === "running" || n.status === "pending");
                return (
                  <li key={n.id || i}>
                    <button onClick={() => setSelected(i)} className="flex w-full items-center gap-4 rounded-xl py-3 text-left hover:bg-stone-50 dark:hover:bg-[#2e2e2c]">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-300 text-stone-600 dark:border-[#3a3b3e] dark:text-[#c4c7c5]">
                        {run ? <Dots /> : <Icon size={20} />}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[17px]">
                        {n.primary || n.toolName || "Adım"}
                        {n.secondary && <span className="ml-2 font-mono text-[13px] text-stone-400">{n.secondary}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
              {!nodes.length && <li className="py-6 text-center text-stone-400">Henüz adım yok</li>}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function DevinAgentView({ msg, onApprove, streaming }: Props) {
  const events = msg.autoEvents || [];
  const { phases, running } = useMemo(() => buildAgentPhases(events), [events]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  const allNodes = useMemo(() => phases.flatMap((p) => (p.trace as TraceNode[]).filter(isTool)), [phases]);

  if (!events.length) {
    return streaming ? (
      <div className="flex items-center gap-2.5 py-1 text-[15px] text-stone-500 dark:text-[#9aa0a6]"><Dots />Çalışıyor</div>
    ) : null;
  }
  const pending = msg.agentPending || [];
  const finished = !running;
  // En son masaüstü ekran görüntüsü (varsa) — çalışırken de canlı gibi görünsün
  let shotIdx = -1;
  allNodes.forEach((n, i) => { if (n.icon === Monitor && n.renderContent) shotIdx = i; });

  const openAt = (i: number | null) => { setSelected(i); setOpen(true); };

  return (
    <div className="flex w-full flex-col gap-2.5">
      {pending.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="text-[13px] text-stone-600 dark:text-[#c4c7c5]">Komutu çalıştırmak için onayın gerekiyor</div>
          {pending.map((c, i) => (
            <BashTool
              key={c.id || i}
              state="idle"
              command={String(c.args?.command || c.args?.path || c.name)}
              approval={{
                onRun: () => onApprove?.(true),
                onSkip: () => onApprove?.(false),
                runLabel: "Çalıştır",
                skipLabel: "Atla",
              }}
            />
          ))}
        </div>
      )}

      {phases.map((ph, i) => {
        const nodes = (ph.trace as TraceNode[]).filter(isTool);
        const last = nodes[nodes.length - 1];
        const anyRunning = !finished && (ph.working || nodes.some((n) => n.status === "running" || n.status === "pending"));
        const label = nodes.length > 1 && !anyRunning ? `${nodes.length} işlem` : (anyRunning && !last ? "Çalışıyor" : last?.primary || "Çalışıyor");
        const hint = nodes.length === 1 || anyRunning ? last?.secondary : undefined;
        const Icon = last ? iconFor(last) : SquareTerminal;
        const streamingMsg = !finished && i === phases.length - 1 && !ph.narration;
        return (
          <div key={i} className="flex flex-col gap-2">
            {(nodes.length > 0 || ph.working) && (
              <ToolRow label={label} hint={hint} running={anyRunning} Icon={Icon} onClick={() => openAt(null)} />
            )}
            {ph.message && stripInternalText(ph.message) && <FadeText content={stripInternalText(ph.message)} streaming={streamingMsg} />}
          </div>
        );
      })}

      {shotIdx >= 0 && (
        <button onClick={() => openAt(shotIdx)} className="w-full max-w-xs overflow-hidden rounded-xl text-left" aria-label="Masaüstü ekran görüntüsünü aç">
          {allNodes[shotIdx].renderContent?.()}
        </button>
      )}

      <AgentTransparency events={events} />
      <AgentArtifacts events={events} url={msg.autoUrl} />
      {events.filter((e: any) => e?.type === "map" && e.data).map((e: any, i: number) => <AgentMap key={i} data={e.data} />)}

      {open && <Sheet nodes={allNodes} selected={selected} setSelected={setSelected} onClose={() => setOpen(false)} finished={finished} />}
    </div>
  );
}
