// ============================================================================
// src/components/DevinAgentView.tsx
// Ajan olaylarını (plan / tool_call / terminal / file_* / desktop_*) TERMİNAL
// İLE AYNI arayüzde (ai-agent-response) gösterir. Tek dönüştürücü:
// src/lib/agentEvents.tsx → buildAgentTrace.
// ============================================================================
import { useMemo } from "react";
import { ThinkingState, StreamingText, type TraceNode } from "@/components/ui/ai-agent-response";
import { BashTool } from "@/components/ui/bash-tool";
import { buildAgentPhases } from "@/lib/agentEvents";
import type { Msg } from "../types";

type Props = {
  msg: Msg;
  /** Kullanıcı komutu onaylarsa/atlar ise çağrılır */
  onApprove?: (approved: boolean) => void;
};

const MESSAGE_CLASS =
  "font-sans text-[14.5px] leading-relaxed text-foreground/90 select-text whitespace-pre-line text-pretty";

export default function DevinAgentView({ msg, onApprove }: Props) {
  const events = msg.autoEvents || [];

  const { phases } = useMemo(() => buildAgentPhases(events), [events]);

  if (!events.length) return null;

  const pending = msg.agentPending || [];

  return (
    <div className="flex w-full flex-col gap-4">
      {pending.length > 0 && (
        <div className="my-1 flex flex-col gap-2">
          <div className="text-[12px] font-medium text-amber-600 dark:text-amber-400">
            ⚠ Komut çalıştırmak için onayın gerekiyor
          </div>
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
        <div key={i} className="flex flex-col gap-1">
          {(ph.trace.length > 0 || ph.working) && (
            <ThinkingState
              live
              running={ph.working}
              autoPlay={false}
              defaultExpanded={true}
              workingLabel="Working..."
              nodes={ph.trace as TraceNode[]}
            />
          )}

          {ph.message &&
            (ph.narration ? (
              <StreamingText text={ph.message} className="pt-0" />
            ) : (
              <div className={MESSAGE_CLASS}>{ph.message}</div>
            ))}
        </div>
      ))}
    </div>
  );
}
