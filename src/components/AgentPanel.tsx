"use client";

import * as React from "react";
import {
  AgentWorkflow,
  PixelDotsLoader,
  type AgentPhase,
  type TraceNode,
  type DiffRow,
} from "@/components/ui/ai-agent-response";
import Avatar from "@/components/ui/avatar-orb";
import ApprovalCard, { type ApprovalAnswers, type AIQuestion } from "@/components/ui/approval-card";
import { Suggestions, SuggestionList, Suggestion } from "@/components/ui/suggestions";
import UserLearningDrawer from "@/components/UserLearningDrawer";
import { useUserProfile } from "@/hooks/useUserProfile";
import { buildProfileSummary, recordInteraction } from "@/services/userProfile";
import { Send, Monitor, Check, Brain, Play, X, Loader2, ChevronDown } from "lucide-react";

type PendingCmd = { id: string; name: string; args: Record<string, unknown> };

const FOLLOWUPS = [
  "Ekranda ne var, göster",
  "Chrome'da google.com aç",
  "Masaüstünde bir form doldur",
  "Bir klasör oluştur ve dosya yaz",
  "Sistemi kontrol et",
];

/** Olay → TraceNode dönüşümleri. */
function nodeFromEvent(ev: any): TraceNode | null {
  const d = ev.data || {};
  switch (ev.type) {
    case "task_start":
      return { type: "step", primary: "Görev", secondary: String(d.task || ""), status: "completed" };
    case "plan":
      return d.text
        ? { type: "reasoning", sentences: String(d.text).split("\n").filter(Boolean).slice(0, 8), durationSeconds: 3 }
        : null;
    case "thinking":
    case "reasoning":
      return d.text ? { type: "reasoning", sentences: String(d.text).split("\n").filter(Boolean).slice(0, 6) || [String(d.text)] } : null;
    case "tool_call":
      return {
        type: "tool",
        primary: String(d.name || "Araç"),
        secondary: typeof d.args === "object" ? JSON.stringify(d.args).slice(0, 90) : String(d.args || ""),
        mono: true,
        status: "running",
      };
    case "terminal":
      return {
        type: "terminal",
        primary: "Komut çalıştır",
        command: String(d.command || ""),
        output: String(d.output || ""),
        exitCode: d.exitCode ?? 0,
        durationMs: d.durationMs,
        status: d.blocked ? "failed" : "completed",
      };
    case "file_created": {
      const content = String(d.content || "");
      const lines = content.split("\n");
      const rows: DiffRow[] = lines.slice(0, 400).map((t, i) => ({ old: null, cur: i + 1, type: "add" as const, text: t }));
      return {
        type: "tool",
        primary: "Dosya oluşturuldu",
        secondary: String(d.path || ""),
        mono: true,
        add: lines.length,
        del: 0,
        diffFile: String(d.path || "yeni-dosya"),
        diffRows: rows,
        status: "completed",
        defaultOpen: true,
      };
    }
    case "file_edited":
      return {
        type: "tool",
        primary: "Dosya düzenlendi",
        secondary: String(d.path || ""),
        mono: true,
        add: Number(d.added || 0),
        del: Number(d.removed || 0),
        diffFile: String(d.path || "dosya"),
        diffRows: Array.isArray(d.diffRows) ? d.diffRows : [],
        status: "completed",
        defaultOpen: true,
      };
    case "tool_result":
      return {
        type: "tool",
        primary: String(d.name || "Araç") + " sonucu",
        secondary: String(d.output || "").slice(0, 90),
        details: [{ text: d.error ? "✗ hata" : "✓ tamamlandı", tone: d.error ? ("error" as const) : ("add" as const) }],
        status: d.error ? "failed" : "completed",
      };
    case "desktop_screenshot": {
      const img = String(d.image || "");
      if (!img) return null;
      return {
        type: "tool",
        primary: "Masaüstü ekran görüntüsü",
        secondary: String(d.screen || "1024x768"),
        icon: Monitor,
        status: "completed",
        defaultOpen: true,
        renderContent: () => (
          <img src={img} alt="Ubuntu masaüstü" className="w-full rounded-lg border border-border/70 shadow-sm" />
        ),
      };
    }
    case "desktop_action":
      return {
        type: "tool",
        primary: String(d.name || "masaüstü").replace("desktop_", ""),
        secondary: String(d.output || "").slice(0, 100),
        mono: false,
        status: "completed",
      };
    case "verify":
      return {
        type: "step",
        primary: "Doğrulama",
        secondary: d.ok === false ? "başarısız" : "geçti",
        details: d.output ? [{ text: String(d.output).slice(0, 300) }] : undefined,
        status: d.ok === false ? "failed" : "completed",
      };
    case "error":
      return { type: "step", primary: "Hata", secondary: String(d.message || "").slice(0, 160), status: "failed" };
    default:
      return null;
  }
}

export default function AgentPanel() {
  const { profile, refresh } = useUserProfile();
  const [prompt, setPrompt] = React.useState("");
  const [phases, setPhases] = React.useState<AgentPhase[]>([]);
  const [running, setRunning] = React.useState(false);
  const [history, setHistory] = React.useState<Array<{ role: "user" | "assistant"; content: string }>>(() => {
    try {
      const raw = localStorage.getItem("miniai.agent-history.v1");
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.slice(-20) : [];
    } catch (_) {
      return [];
    }
  });

  // Kalıcı hafıza: ajan geçmişi oturumlar arası korunur.
  React.useEffect(() => {
    try { localStorage.setItem("miniai.agent-history.v1", JSON.stringify(history.slice(-20))); } catch (_) { /* kota */ }
  }, [history]);
  const [lastTask, setLastTask] = React.useState("");
  const [pending, setPending] = React.useState<PendingCmd[] | null>(null);
  const [aiQuestions, setAiQuestions] = React.useState<AIQuestion[]>([]);
  const [desktopShot, setDesktopShot] = React.useState<string | null>(null);
  const [learningOpen, setLearningOpen] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);

  const askAIQuestions = React.useCallback(async (task: string, answers?: ApprovalAnswers) => {
    const system = `You are Mini's real task-intake engine. Before creating files or running commands, decide whether critical user information is missing. If the task is clear, return JSON status ready with an empty questions array. If critical information is missing, return need_input and generate up to 4 questions yourself. Never use a fixed question list. Do not ask technical implementation questions. Each question must have id, question, kind (choice/text), and AI-generated options (2-5 for choice). Return JSON only.`;
    const user = [`TASK:\n${task}`, answers && Object.keys(answers).length ? `ANSWERS:\n${Object.entries(answers).map(([id, value]) => `- ${id}: ${value}`).join('\n')}` : ''].filter(Boolean).join('\n\n');
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'fast', messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    });
    if (!res.ok) throw new Error('AI question engine HTTP ' + res.status);
    const data = await res.json();
    const raw = String(data?.text || '').trim();
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const jsonText = fenced ? fenced[1] : raw;
    const start = jsonText.indexOf('{');
    const end = jsonText.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('AI question engine returned invalid JSON.');
    const parsed = JSON.parse(jsonText.slice(start, end + 1));
    if (parsed.status === 'need_input' && Array.isArray(parsed.questions) && parsed.questions.length) {
      return { status: 'need_input' as const, questions: parsed.questions.slice(0, 4).map((q: any, i: number) => ({
        id: String(q.id || 'question_' + (i + 1)),
        question: String(q.question || 'Bu görev için bir ayrıntıyı netleştirebilir misin?'),
        kind: q.kind === 'text' ? 'text' as const : 'choice' as const,
        options: Array.isArray(q.options) ? q.options.map(String).filter(Boolean).slice(0, 5) : [],
      })) };
    }
    return { status: 'ready' as const, questions: [] };
  }, []);
  const run = React.useCallback(
    async (task: string, opts?: { approved?: PendingCmd[]; intakeAnswers?: ApprovalAnswers; skipIntake?: boolean }) => {
      if (!task.trim() || running) return;
      setRunning(true);
      setPending(null);

      const trace: TraceNode[] = [];
      let finalMessage = "";
      let responseRenderTimer: ReturnType<typeof setTimeout> | null = null;
      const push = () => setPhases([{ trace: [...trace], message: finalMessage || undefined }]);
      const queueResponseRender = () => {
        if (responseRenderTimer !== null) return;
        responseRenderTimer = setTimeout(() => {
          responseRenderTimer = null;
          push();
        }, 50);
      };
      const flushResponseRender = () => {
        if (responseRenderTimer !== null) {
          clearTimeout(responseRenderTimer);
          responseRenderTimer = null;
        }
        push();
      };

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        if (!opts?.skipIntake) {
          const intake = await askAIQuestions(task, opts?.intakeAnswers);
          if (intake.status === 'need_input') {
            setLastTask(task);
            setAiQuestions(intake.questions);
            setPhases([{ trace: [{ type: 'step', primary: 'Mini soru soruyor', secondary: intake.questions.length + ' kritik ayrıntı netleştirilecek', status: 'pending' }] }]);
            return;
          }
        }
        const enrichedTask = opts?.intakeAnswers && Object.keys(opts.intakeAnswers).length
          ? task + '\n\nKULLANICININ MINI SORULARINA CEVAPLARI:\n' + Object.entries(opts.intakeAnswers).map(([id, value]) => '- ' + id + ': ' + value).join('\n')
          : task;
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: "anon", Authorization: "Bearer anon" },
          body: JSON.stringify({
            operation: "run",
            prompt: enrichedTask,
            history: history.slice(-12),
            profile: buildProfileSummary(profile),
            sandboxId: localStorage.getItem("mini_agent_sandbox_id") || undefined,
            ...(opts?.approved ? { approved: opts.approved } : {}),
          }),
          signal: ctrl.signal,
        });
        if (!res.body) throw new Error("Akış yok");

        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const parts = buf.split("\n\n");
          buf = parts.pop() || "";

          for (const part of parts) {
            const line = part.split("\n").find((l) => l.startsWith("data: "));
            if (!line) continue;
            let ev: any;
            try { ev = JSON.parse(line.slice(6)); } catch { continue; }
            const d = ev.data || {};

            if (ev.type === "sandbox" && d.id) localStorage.setItem("mini_agent_sandbox_id", String(d.id));
            if (ev.type === "desktop_screenshot" && d.image) setDesktopShot(String(d.image));
            if (ev.type === "await_approval") {
              const cmds: PendingCmd[] = Array.isArray(d.commands) ? d.commands : [];
              setPending(cmds);
              trace.push({ type: "step", primary: "Onay bekleniyor", secondary: `${cmds.length} adım önerildi`, status: "pending" });
              push();
              continue;
            }
            if (ev.type === "response_delta") {
              finalMessage += d.text || "";
              queueResponseRender();
              continue;
            }
            if (ev.type === "response" || ev.type === "task_complete") {
              finalMessage = d.text || d.response || finalMessage;
              flushResponseRender();
              continue;
            }
            if (ev.type === "summary") continue;

            const node = nodeFromEvent(ev);
            if (node) { trace.push(node); push(); }
          }
        }

        flushResponseRender();
        if (finalMessage) {
          setHistory((h) => [...h, { role: "user", content: task }, { role: "assistant", content: finalMessage }]);
          recordInteraction(profile.userId, { userText: task, assistantText: finalMessage });
          refresh();
        }
      } catch (e: any) {
        if (responseRenderTimer !== null) {
          clearTimeout(responseRenderTimer);
          responseRenderTimer = null;
        }
        if (e?.name !== "AbortError") {
          finalMessage = "⚠ Bağlantı hatası: " + String(e?.message || e);
          trace.push({ type: "step", primary: "Bağlantı hatası", secondary: String(e?.message || e), status: "failed" });
          push();
        }
      } finally {
        setRunning(false);
        abortRef.current = null;
      }
    },
    [running, history, profile, refresh, askAIQuestions],
  );

  const submit = (e?: React.FormEvent, text?: string) => {
    e?.preventDefault();
    const t = (text ?? prompt).trim();
    if (!t) return;
    setPrompt("");
    setLastTask(t);
    void run(t);
  };

  const answerAIQuestions = (answers: ApprovalAnswers) => {
    const task = lastTask;
    setAiQuestions([]);
    void run(task, { intakeAnswers: answers });
  };

  const approve = () => {
    if (!pending) return;
    const cmds = pending;
    void run(lastTask, { approved: cmds });
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      {/* Üst bar: logo animasyonu + öğrenme modu */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Avatar size="sm" color="blue" blinking />
          <span className="text-[13px] font-medium tracking-tight">Mini Ajan</span>
        </div>
        <button
          type="button"
          onClick={() => setLearningOpen(true)}
          className="flex items-center gap-1.5 rounded-lg border border-border/60 px-2.5 py-1 text-[12px] text-muted-foreground transition-colors hover:border-border hover:text-foreground"
        >
          <Brain className="size-3.5" />
          Öğrenme Modu
          {profile.notes.length > 0 && (
            <span className="rounded-full bg-muted px-1.5 text-[10px] tabular-nums">{profile.notes.length}</span>
          )}
        </button>
      </div>

      <form onSubmit={submit} className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Mini'ye bir görev ver… (örn: Chrome'da google.com aç ve ekranı göster)"
          className="flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted-foreground/60"
        />
        {running ? (
          <button type="button" onClick={() => abortRef.current?.abort()} className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
            Durdur
          </button>
        ) : (
          <button type="submit" className="rounded-md bg-primary px-2.5 py-1.5 text-primary-foreground">
            <Send className="size-3.5" />
          </button>
        )}
      </form>

      {aiQuestions.length > 0 && !running && (
        <div className="rounded-2xl border border-border/70 bg-card/70 p-3">
          <div className="mb-3">
            <div className="text-[13px] font-semibold">Mini AI sorusu</div>
            <p className="text-[11px] text-muted-foreground">
              Bu sorular AI tarafından, verdiğin göreve göre oluşturuldu.
            </p>
          </div>
          <ApprovalCard
            questions={aiQuestions}
            onSubmit={answerAIQuestions}
            onDismiss={() => setAiQuestions([])}
          />
        </div>
      )}

      {/* Öneriler (boş durumda) */}
      {phases.length === 0 && (
        <Suggestions onSelect={(v) => submit(undefined, v)}>
          <SuggestionList className="justify-start">
            {FOLLOWUPS.slice(0, 4).map((s) => (
              <Suggestion key={s} label={s}>{s}</Suggestion>
            ))}
          </SuggestionList>
        </Suggestions>
      )}

      {phases.length > 0 && (
        <div className="flex justify-end">
          <div className="rounded-2xl bg-muted px-4 py-2.5 text-[14px] leading-relaxed text-foreground max-w-[88%]">{lastTask}</div>
        </div>
      )}

      {/* Onay kartı */}
      {pending && pending.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="mb-2 flex items-center gap-2 text-[13px] font-medium">
            <Play className="size-3.5 text-violet-500" />
            Ajan {pending.length} adım öneriyor
          </div>
          <ul className="mb-3 flex flex-col gap-1">
            {pending.map((c, i) => (
              <li key={c.id || i} className="flex items-center gap-2 font-mono text-[11.5px] text-muted-foreground">
                <span className="text-violet-500">{c.name}</span>
                <span className="truncate">{JSON.stringify(c.args)}</span>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button onClick={approve} className="flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-[12px] text-background">
              <Check className="size-3.5" /> Onayla ve çalıştır
            </button>
            <button onClick={() => setPending(null)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground">
              <X className="size-3.5" /> İptal
            </button>
          </div>
        </div>
      )}

      {phases.length > 0 && (
        <AgentWorkflow phases={phases} workingLabel={running ? "Çalışıyor…" : "Tamamlandı"} />
      )}

      {/* Desktop (Ubuntu masaüstü) ekran görüntüsü — açılıp kapanabilir */}
      {desktopShot && (
        <details open className="rounded-xl border border-border bg-card p-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-medium">
            <Monitor className="size-3.5 text-sky-500" />
            desktop:
            <span className="ml-auto text-muted-foreground">
              <ChevronDown className="size-3.5" />
            </span>
          </summary>
          <img src={desktopShot} alt="Ubuntu masaüstü" className="mt-3 w-full rounded-lg border border-border/70" />
        </details>
      )}

      {/* Yanıt sonrası öneriler */}
      {!running && phases.length > 0 && (
        <Suggestions onSelect={(v) => submit(undefined, v)}>
          <SuggestionList className="justify-start">
            {FOLLOWUPS.slice(1, 4).map((s) => (
              <Suggestion key={s} label={s}>{s}</Suggestion>
            ))}
          </SuggestionList>
        </Suggestions>
      )}

      {running && (
        <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <PixelDotsLoader />
          <span>Ajan çalışıyor…</span>
        </div>
      )}

      <UserLearningDrawer open={learningOpen} onOpenChange={setLearningOpen} />
    </div>
  );
}
