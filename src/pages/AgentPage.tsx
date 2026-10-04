"use client";

import AgentPanel from "@/components/AgentPanel";

/**
 * /agent — Mini Ajan Modu.
 * Terminal ile aynı arayüz (ai-agent-response), gerçek /api/agent akışına bağlı.
 */
export default function AgentPage() {
  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col items-center justify-start pt-12 pb-24 px-4 sm:px-6 selection:bg-primary/20 antialiased">
      <div className="w-full max-w-2xl flex flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold tracking-tight">Mini Ajan</h1>
          <p className="text-[13px] text-muted-foreground">
            Görevini yaz; ajan planlar, araçları çalıştırır ve doğrular.
          </p>
        </header>
        <AgentPanel />
      </div>
    </div>
  );
}
