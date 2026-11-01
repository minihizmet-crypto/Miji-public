// ============================================================================
// src/lib/agentEvents.tsx
// Ajan SSE olaylarını (task_start / plan / tool_call / terminal / file_* /
// desktop_* / verify / summary / response_delta ...) TEK yerden arayüz
// düğümlerine (TraceNode) çevirir. Hem sohbet "Ajan modu" (DevinAgentView)
// hem de Ajan paneli (AgentPanel) bunu kullanır → tutarlı görünüm.
// ============================================================================
import { createElement } from "react";
import { Monitor, SquareTerminal } from "lucide-react";
import type { TraceNode, DiffRow } from "@/components/ui/ai-agent-response";
import { BashTool } from "@/components/ui/bash-tool";

const data = (raw: any): any => (raw && raw.data && typeof raw.data === "object" ? raw.data : raw || {});

const asRows = (content: string): DiffRow[] =>
  String(content || "")
    .split("\n")
    .slice(0, 400)
    .map((t, i) => ({ old: null, cur: i + 1, type: "add" as const, text: t }));

const prettyDesktop = (name: string) =>
  String(name || "masaüstü").replace(/^desktop_/, "").replace(/_/g, " ");

export type BuildResult = { trace: TraceNode[]; message: string; desktopShot: string | null };

export function buildAgentTrace(events: any[] = []): BuildResult {
  const trace: TraceNode[] = [];
  const message = { text: "" };
  let desktopShot: string | null = null;

  // Ön-tarama: hangi tool_call'ların GERÇEK çalıştırma olayı var? (çift satır olmasın)
  const terminalCmds = new Set<string>();
  const filePaths = new Set<string>();
  let screenshotDone = false;
  for (const raw of events) {
    const e = data(raw);
    if (raw?.type === "terminal" && e.command != null) terminalCmds.add(String(e.command));
    if (raw?.type === "file_created" || raw?.type === "file_edited") filePaths.add(String(e.path || ""));
    if (raw?.type === "desktop_screenshot" && e.image) screenshotDone = true;
  }

  const bashNode = (cmd: string, output?: string): TraceNode => ({
    type: "tool",
    primary: "Komut Çalıştır",
    secondary: cmd.slice(0, 70),
    mono: true,
    icon: SquareTerminal,
    command: cmd,
    output,
    status: output === undefined ? "running" : "completed",
    renderContent: () =>
      createElement(BashTool, {
        state: output === undefined ? "running" : "idle",
        command: cmd,
        output,
      }),
  });

  for (const raw of events) {
    const e = data(raw);
    switch (raw?.type) {
      case "task_start":
        trace.push({ type: "step", primary: "Görev", secondary: String(e.task || "").slice(0, 90), status: "completed" });
        break;

      case "plan": {
        const text = String(e.text || "").trim();
        const steps = text
          .split("\n")
          .map((s) => s.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "").trim())
          .filter(Boolean)
          .slice(0, 8);
        if (steps.length) {
          trace.push({ type: "step", primary: "Plan", secondary: `${steps.length} adım`, status: "completed" });
          steps.forEach((st, i) =>
            trace.push({ type: "step", primary: `Adım ${i + 1}`, secondary: st, status: "completed" }),
          );
        } else if (text) {
          trace.push({ type: "reasoning", sentences: [text.slice(0, 200)], durationSeconds: 2 });
        }
        break;
      }

      case "thinking":
      case "reasoning": {
        const text = String(e.text || "").trim();
        if (text)
          trace.push({
            type: "reasoning",
            sentences: text.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 8),
            durationSeconds: Math.max(1, Math.round((text.length || 40) / 90)),
          });
        break;
      }

      case "tool_call": {
        const nm = String(e.name || "Araç");
        const a: any = e.args || {};
        if (nm === "run_command" && a.command) {
          const cmd = String(a.command);
          if (terminalCmds.has(cmd)) break; // çalıştırma olayı zaten var
          trace.push(bashNode(cmd, undefined));
        } else if (nm === "write_file" || nm === "edit_file") {
          if (filePaths.has(String(a.path || ""))) break;
          trace.push({
            type: "tool",
            primary: nm === "write_file" ? "Dosya yaz" : "Dosya düzenle",
            secondary: String(a.path || ""),
            mono: true,
            status: "running",
          });
        } else if (nm === "desktop_screenshot") {
          if (screenshotDone) break;
          trace.push({ type: "tool", primary: "Ekran görüntüsü alınıyor", secondary: "masaüstü", icon: Monitor, status: "running" });
        } else if (nm.startsWith("desktop_")) {
          trace.push({ type: "tool", primary: prettyDesktop(nm), secondary: JSON.stringify(a).slice(0, 70), mono: true, status: "running" });
        } else {
          trace.push({
            type: "tool",
            primary: nm,
            secondary: typeof a === "object" && a ? JSON.stringify(a).slice(0, 90) : String(a || ""),
            mono: true,
            status: "running",
          });
        }
        break;
      }

      case "terminal": {
        const cmd = String(e.command || "");
        // Komut çalıştırma → BashTool ile (CLI görünümü)
        trace.push({
          ...bashNode(cmd, String(e.output || "")),
          status: e.blocked ? "failed" : "completed",
          details: e.blocked
            ? [{ text: String(e.output || ""), tone: "error" as const }]
            : undefined,
        });
        break;
      }

      case "file_created": {
        const content = String(e.content || "");
        trace.push({
          type: "tool",
          primary: "Dosya oluşturuldu",
          secondary: String(e.path || ""),
          mono: true,
          add: content ? content.split("\n").length : 0,
          del: 0,
          diffFile: String(e.path || "yeni-dosya"),
          diffRows: asRows(content),
          status: "completed",
          defaultOpen: true,
        });
        break;
      }

      case "file_edited": {
        trace.push({
          type: "tool",
          primary: "Dosya düzenlendi",
          secondary: String(e.path || ""),
          mono: true,
          add: Number(e.added || 0),
          del: Number(e.removed || 0),
          diffFile: String(e.path || "dosya"),
          diffRows: Array.isArray(e.diffRows) ? e.diffRows : [],
          status: "completed",
          defaultOpen: true,
        });
        break;
      }

      case "desktop_screenshot": {
        const img = String(e.image || "");
        if (!img) break;
        desktopShot = img;
        trace.push({
          type: "tool",
          primary: "Masaüstü ekran görüntüsü",
          secondary: String(e.screen || "Ubuntu masaüstü"),
          icon: Monitor,
          status: "completed",
          defaultOpen: true,
          renderContent: () =>
            createElement("img", {
              src: img,
              alt: "Ubuntu masaüstü",
              className: "w-full rounded-lg border border-border/70 shadow-sm",
            }),
        });
        break;
      }

      case "desktop_action": {
        trace.push({
          type: "tool",
          primary: prettyDesktop(String(e.name || "")),
          secondary: String(e.output || "").slice(0, 110),
          status: "completed",
        });
        break;
      }

      case "tool_result": {
        const last = trace[trace.length - 1];
        if (last && last.status === "running") last.status = "completed";
        const out = String(e.output || "").trim();
        if (out)
          trace.push({
            type: "tool",
            primary: String(e.name || "Araç") + " sonucu",
            secondary: out.split("\n")[0].slice(0, 90),
            details: [{ text: out.slice(0, 400), tone: e.error ? ("error" as const) : ("muted" as const) }],
            status: e.error ? "failed" : "completed",
          });
        break;
      }

      case "verify":
        trace.push({
          type: "step",
          primary: "Doğrulama",
          secondary: e.ok === false ? "eksik bulundu, tamamlanıyor…" : "geçti",
          status: e.ok === false ? "pending" : "completed",
        });
        break;

      case "summary": {
        const files = Array.isArray(e.files) ? e.files : [];
        if (files.length || e.added || e.removed)
          trace.push({
            type: "diffs",
            primary: "Değişiklikler",
            secondary: files.slice(0, 3).join(", "),
            add: e.added || undefined,
            del: e.removed || undefined,
            status: "completed",
          });
        break;
      }

      case "response_delta":
        message.text += String(e.text || "");
        break;

      case "response":
      case "task_complete":
        if (e.text || e.response) message.text = String(e.text || e.response);
        break;

      case "error":
        trace.push({ type: "step", primary: "Hata", secondary: String(e.message || "").slice(0, 140), status: "failed" });
        break;

      default:
        break;
    }
  }

  if (message.text && !trace.some((t) => t.primary === "Yanıt"))
    trace.push({ type: "step", primary: "Yanıt", status: "completed" });

  return { trace, message: message.text, desktopShot };
}

/** Akış hâlâ sürüyor mu? (done/task_complete/error gelmediyse) */
export function isAgentRunning(events: any[] = []): boolean {
  return (
    !events.some((e) => e?.type === "done" || e?.type === "task_complete") &&
    !events.some((e) => e?.type === "error")
  );
}

// ============================================================================
// FAZLAR — ekran görüntüsündeki akış: [çalışma bloğu] → mesaj → [çalışma bloğu] → mesaj …
// Sunucu ara metni ("şunu yapıyorum…") plan'dan SONRA gelen `thinking` olayı olarak
// yollar; bu metin o fazın mesajı olur, sonraki araçlar yeni faza girer.
// Son yanıt (response_delta / response / task_complete) son fazın mesajıdır.
// ============================================================================
export type AgentPhaseView = {
  trace: TraceNode[];
  message: string;
  /** true → mesaj tek parça gelen ara metin (daktilo efektiyle yazılır); false → akan son yanıt */
  narration: boolean;
  /** Bu faz şu an çalışıyor mu? (Working… göstergesi) */
  working: boolean;
};

export function buildAgentPhases(events: any[] = []): { phases: AgentPhaseView[]; running: boolean } {
  const running = isAgentRunning(events);
  type Group = { events: any[]; message: string; narration: boolean };
  const groups: Group[] = [{ events: [], message: "", narration: false }];
  let sawPlan = false;
  let finalText = "";

  for (const raw of events) {
    const e = data(raw);
    const type = raw?.type;
    const cur = groups[groups.length - 1];

    if (type === "response_delta") {
      finalText += String(e.text || "");
      continue;
    }
    if (type === "response" || type === "task_complete") {
      if (e.text || e.response) finalText = String(e.text || e.response);
      continue;
    }
    if (type === "thinking") {
      const text = String(e.text || "").trim();
      if (!text) continue;
      if (cur.message) {
        groups.push({ events: [], message: text, narration: true });
      } else {
        cur.message = text;
        cur.narration = true;
      }
      groups.push({ events: [], message: "", narration: false });
      continue;
    }
    if (type === "plan") sawPlan = true;
    cur.events.push(raw);
  }

  // Sondaki boş (olaysız, mesajsız) grubu at; son yanıtı ekle
  const last = groups[groups.length - 1];
  if (finalText) {
    if (last.message || (!last.events.length && groups.length > 1)) {
      if (!last.events.length && !last.message) groups.pop();
      groups.push({ events: [], message: finalText, narration: false });
    } else {
      last.message = finalText;
      last.narration = false;
    }
  } else if (!last.events.length && !last.message) {
    groups.pop();
  }

  const phases: AgentPhaseView[] = groups.map((g) => ({
    trace: g.events.length ? buildAgentTrace(g.events).trace.filter((t) => t.primary !== "Yanıt") : [],
    message: g.message,
    narration: g.narration,
    working: false,
  }));

  // Çalışma göstergesi: akış sürüyorsa ve son yanıt henüz başlamadıysa, en sondaki blok "Working…"
  if (running && !finalText) {
    const tail = phases[phases.length - 1];
    if (tail && !tail.message) tail.working = true;
    else phases.push({ trace: [], message: "", narration: false, working: true });
  }

  return { phases, running };
}


/** Olaylardan nihai yanıt metnini çıkarır (response_delta / response / task_complete). */
export function agentFinalText(events: any[] = []): string {
  let t = "";
  for (const raw of events) {
    const e = raw?.data ?? raw;
    if (raw?.type === "response_delta") t += String(e?.text || "");
    else if (raw?.type === "response" || raw?.type === "task_complete") {
      const v = e?.text || e?.response;
      if (v) t = String(v);
    }
  }
  return t.trim();
}

/** Geçmişe kaydetmek için ajan olaylarını küçültür: görüntü/base64 atılır, uzun çıktılar kısaltılır,
 *  yanıt tek `response` olayında toplanır ve akış her zaman "bitti" olarak kapatılır. */
export function slimAgentEvents(events: any[] = []): any[] {
  const out: any[] = [];
  const skip = new Set(["sandbox", "log", "site_pack", "continue", "await_approval", "response", "response_delta", "task_complete", "done", "summary"]);
  for (const raw of events) {
    if (!raw || skip.has(raw.type)) continue;
    const d = raw.data && typeof raw.data === "object" ? { ...raw.data } : null;
    if (d) {
      for (const k of Object.keys(d)) {
        const v = d[k];
        if (raw.type === "file_shared" && k === "b64") {
          if (String(v).length > 200000) { delete d.b64; d.expired = true; }
          continue;
        }
        if (/image|screenshot|b64|base64/i.test(k) || (typeof v === "string" && v.startsWith("data:"))) delete d[k];
        else if (typeof v === "string" && v.length > 900) d[k] = v.slice(0, 900) + "…";
      }
    }
    out.push(d ? { type: raw.type, data: d } : { type: raw.type, message: raw.message });
    if (out.length >= 80) break;
  }
  const finalText = agentFinalText(events);
  if (finalText) out.push({ type: "response", data: { text: finalText.slice(0, 12000) } });
  out.push({ type: "done", ok: true });
  return out;
}
