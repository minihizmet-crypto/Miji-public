// ============================================================================
// src/components/DevinAgentView.tsx
// Ajan olaylarını (plan / tool_call / terminal / file_* / desktop_*) TERMİNAL
// İLE AYNI arayüzde (ai-agent-response) gösterir. Tek dönüştürücü:
// src/lib/agentEvents.tsx → buildAgentTrace.
// ============================================================================
import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronRight, Loader2, X } from "lucide-react";
import { BashTool } from "@/components/ui/bash-tool";
import { buildAgentPhases } from "@/lib/agentEvents";
import type { TraceNode } from "@/components/ui/ai-agent-response";
import type { Msg } from "../types";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";

type Props = {
  msg: Msg;
  /** Kullanıcı komutu onaylarsa/atlar ise çağrılır */
  onApprove?: (approved: boolean) => void;
};

function StepRow({ node }: { node: TraceNode }) {
  const label = node.primary || node.toolName || "Adım";
  const detail = node.secondary || "";
  const failed = node.status === "failed";
  const running = node.status === "running" || node.status === "pending";
  const custom = typeof (node as any).renderContent === "function" ? (node as any).renderContent() : null;
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-start gap-2.5 text-[13px] leading-snug">
        <span className="mt-[2px] flex h-4 w-4 shrink-0 items-center justify-center">
          {running ? (
            <Loader2 size={13} className="animate-spin text-stone-400" />
          ) : failed ? (
            <X size={13} className="text-red-500" />
          ) : (
            <Check size={13} className="text-stone-400" />
          )}
        </span>
        <span className="min-w-0">
          <span className="text-stone-700 dark:text-[#c4c7c5]">{label}</span>
          {detail && (
            <span className={`ml-2 break-all text-stone-400 dark:text-[#80868b] ${node.mono ? "font-mono text-[12px]" : ""}`}>{detail}</span>
          )}
        </span>
      </div>
      {custom && <div className="ml-6.5 pl-[26px]">{custom}</div>}
    </li>
  );
}

function Phase({ nodes, working }: { nodes: TraceNode[]; working: boolean }) {
  const [open, setOpen] = useState(false);
  const expanded = open || working;
  const done = nodes.filter((n) => n.status !== "running" && n.status !== "pending").length;
  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-fit items-center gap-1.5 rounded-lg py-1 text-[13px] text-stone-500 transition hover:text-stone-800 dark:text-[#9aa0a6] dark:hover:text-[#e8eaed]"
        aria-expanded={expanded}
      >
        {working ? <Loader2 size={13} className="animate-spin" /> : expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        {working ? "Çalışıyor" : `${done} adım tamamlandı`}
      </button>
      {expanded && (
        <ul className="flex flex-col gap-2 border-l border-stone-200 pl-3 dark:border-[#2b2c2f]">
          {nodes.map((n, i) => (
            <StepRow key={n.id || i} node={n} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default function DevinAgentView({ msg, onApprove }: Props) {
  const events = msg.autoEvents || [];
  const { phases } = useMemo(() => buildAgentPhases(events), [events]);

  if (!events.length) return null;
  const pending = msg.agentPending || [];

  return (
    <div className="flex w-full flex-col gap-3">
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

      {phases.map((ph, i) => (
        <div key={i} className="flex flex-col gap-2">
          {(ph.trace.length > 0 || ph.working) && <Phase nodes={ph.trace as TraceNode[]} working={ph.working} />}
          {ph.message && <MarkdownRenderer content={ph.message} />}
        </div>
      ))}
    </div>
  );
}
