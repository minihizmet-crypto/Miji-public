import type { AutoEvent } from "@/types";

type Props = { events?: AutoEvent[] };
type PromptMessage = { role?: unknown; content?: unknown };
type TraceData = {
  stage?: unknown;
  messages?: PromptMessage[];
  tools?: unknown[];
  toolChoice?: unknown;
  kind?: unknown;
  provider?: unknown;
  status?: unknown;
  durationMs?: unknown;
  error?: unknown;
  text?: unknown;
};

const statusLabel: Record<string, string> = {
  started: "başladı",
  completed: "tamamlandı",
  no_tool_call: "araç çağrısı üretmedi",
  timeout: "zaman aşımına uğradı",
  failed: "başarısız",
  starting: "başlıyor",
};

function pretty(value: unknown): string {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value, null, 2) ?? ""; } catch { return String(value ?? ""); }
}

export default function AgentTransparency({ events = [] }: Props) {
  const prompts = events.filter((event) => event?.type === "agent_prompt");
  const diagnostics = events.filter((event) => event?.type === "agent_diagnostic");
  if (!prompts.length && !diagnostics.length) return null;

  return (
    <details open className="w-full rounded-xl border border-stone-300/80 bg-stone-50/80 text-stone-700 dark:border-[#3a3b3e] dark:bg-[#1b1b1a] dark:text-[#d6d6d6]">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-[13px] font-medium">
        <span aria-hidden="true">▸</span>
        <span className="flex-1">Ajanın gönderdiği talimatlar ve işlem günlüğü</span>
        {diagnostics.length > 0 && <span className="text-[11px] opacity-65">{diagnostics.length} kayıt</span>}
      </summary>
      <div className="flex max-h-[65vh] flex-col gap-3 overflow-y-auto border-t border-stone-200 px-3 py-3 text-[12px] dark:border-[#3a3b3e]">
        <p className="leading-relaxed opacity-75">Aşağıda bu görev için modele gönderilen mesajlar, etkin araç tanımları ve sağlayıcı denemeleri görünür. Sunucu API anahtarı değerleri gösterilmez; kendi mesajlarına yazdığın hassas bilgiler model bağlamında görünebilir.</p>

        {prompts.map((event, eventIndex) => {
          const data = (event.data || {}) as TraceData;
          const messages = data.messages || [];
          const tools = data.tools || [];
          const toolChoice = data.toolChoice ? String(data.toolChoice) : "";
          return (
            <details key={`prompt-${eventIndex}`} className="rounded-lg border border-stone-200 bg-white dark:border-[#3a3b3e] dark:bg-[#222220]">
              <summary className="cursor-pointer px-3 py-2 font-medium">Model isteği: {String(data.stage || "istem")}</summary>
              <div className="flex flex-col gap-2 px-3 pb-3">
                {toolChoice && <div className="opacity-70">Araç seçimi: <code>{toolChoice}</code></div>}
                {messages.map((message, messageIndex) => (
                  <details key={`message-${messageIndex}`} open={message.role === "system"} className="rounded-md border border-stone-200/80 dark:border-[#3a3b3e]">
                    <summary className="cursor-pointer px-2.5 py-2 font-medium">{String(message.role || "mesaj")} mesajı</summary>
                    <pre className="max-h-[45vh] overflow-auto whitespace-pre-wrap break-words px-2.5 pb-2.5 font-mono text-[11px] leading-relaxed">{pretty(message.content)}</pre>
                  </details>
                ))}
                {tools.length > 0 && (
                  <details className="rounded-md border border-stone-200/80 dark:border-[#3a3b3e]">
                    <summary className="cursor-pointer px-2.5 py-2 font-medium">Etkin araç tanımları ({tools.length})</summary>
                    <pre className="max-h-[45vh] overflow-auto whitespace-pre-wrap break-words px-2.5 pb-2.5 font-mono text-[11px] leading-relaxed">{pretty(tools)}</pre>
                  </details>
                )}
              </div>
            </details>
          );
        })}

        {diagnostics.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <div className="font-medium">Arka plan denemeleri</div>
            {diagnostics.map((event, index) => {
              const data = (event.data || {}) as TraceData;
              const provider = data.provider ? `${String(data.provider)} · ` : "";
              const status = statusLabel[String(data.status || "")] || String(data.status || "bilgi");
              const title = data.kind === "provider_attempt"
                ? `${provider}${status}`
                : `${String(data.stage || data.kind || "Aşama")}${data.status ? ` · ${status}` : ""}`;
              const details = [
                data.durationMs != null ? `${String(data.durationMs)} ms` : "",
                data.error ? String(data.error) : "",
                data.text ? String(data.text) : "",
              ].filter(Boolean).join(" — ");
              return (
                <div key={`diagnostic-${index}`} className="rounded-md bg-white px-2.5 py-2 dark:bg-[#222220]">
                  <div className="font-medium">{title}</div>
                  {details && <div className="mt-0.5 whitespace-pre-wrap break-words font-mono text-[11px] opacity-75">{details}</div>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </details>
  );
}
