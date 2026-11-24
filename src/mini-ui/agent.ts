import { streamAgentSession } from "@/services/devinAgent";
import { agentFinalText, slimAgentEvents } from "@/lib/agentEvents";
import { connectorsPayload, ensureLocation, needsLocation } from "@/lib/connectors";
import { addMsg, getState, newId, patchChat, patchMsg, patchLast, type Attachment, type ChatMsg } from "./store";
import { begin, end, signal, wasStopped } from "./busy";

const SANDBOX_KEY = "mini_agent_sandbox_id";
const sandboxId = () => { try { return localStorage.getItem(SANDBOX_KEY) || undefined; } catch { return undefined; } };
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

/** Ajan modu: görev E2B sandbox'ında çalışır; olaylar (komut, dosya, adım) mesaja akar. */
export async function sendAgent(chatId: string, text: string, attachments: Attachment[] = []): Promise<string> {
  const clean = text.trim();
  const chat = getState().chats.find((c) => c.id === chatId);
  if ((!clean && !attachments.length) || !chat) return "";
  if (!begin(chatId)) return "";

  const history = chat.msgs
    .filter((m) => m.text || m.events?.length)
    .slice(-10)
    .map((m) => ({ role: m.role, content: clip(m.text || agentFinalText(m.events || []), 4000) }))
    .filter((m) => m.content.trim());

  addMsg(chatId, { id: newId(), role: "user", text: clean, at: Date.now(), attachments: attachments.length ? attachments : undefined });
  if (chat.msgs.length === 0 && (!chat.title || chat.title === "Yeni sohbet")) patchChat(chatId, (c) => ({ ...c, title: (clean || attachments[0]?.name || "Yeni görev").replace(/\s+/g, " ").slice(0, 42) }));
  const aid = newId();
  addMsg(chatId, { id: aid, role: "assistant", text: "", at: Date.now(), events: [], status: "Ajan başlıyor…" });

  const files = attachments.filter((a) => a.kind === "text").map((a) => `\n\n[Kullanıcının gönderdiği dosya: "${a.name}"]\n\`\`\`\n${clip(a.data, 30000)}\n\`\`\`\n`).join("");
  const images = attachments.filter((a) => a.kind === "image").map((a) => a.data);
  let final = "";
  try {
    if (needsLocation(clean)) await ensureLocation();
    const meta = await streamAgentSession(
      { operation: "run", prompt: clean + files, history, sandboxId: sandboxId(), images, intent: { tools: true, desktop: false }, connectors: connectorsPayload() },
      {
        signal: signal(),
        onEvent: (snap) => {
          const last: any = snap[snap.length - 1];
          const pend = last?.type === "await_approval" && Array.isArray(last.data?.commands) ? last.data.commands : undefined;
          patchMsg(chatId, aid, (m) => ({ ...m, events: snap, pending: pend, text: agentFinalText(snap), status: undefined }));
        },
      }
    );
    patchMsg(chatId, aid, (m) => ({
      ...m,
      events: slimAgentEvents(m.events || []),
      text: agentFinalText(m.events || []),
      agentMeta: { url: meta.url, fileName: meta.fileName, siteHtml: meta.siteHtml, fileBase64: meta.fileBase64 && meta.fileBase64.length <= 300_000 ? meta.fileBase64 : undefined },
    }));
    final = agentFinalText(getState().chats.find((c) => c.id === chatId)?.msgs.find((m) => m.id === aid)?.events || []);
  } catch (e: any) {
    if (!wasStopped()) {
      const msg = `Ajan hatası: ${String(e?.message || e).slice(0, 160)}`;
      patchMsg(chatId, aid, (m) => ({ ...m, text: m.text || msg, events: [...(m.events || []), { type: "error", message: msg }, { type: "done" }], status: undefined }));
      final = msg;
    }
  } finally {
    end(chatId);
  }
  return final;
}

/** Komut onayı: kullanıcı "Çalıştır" derse onaylı komutlarla aynı oturum sürdürülür; "Atla" derse not düşülür. */
export async function approveAgent(chatId: string, msgId: string, approved: boolean): Promise<void> {
  const chat = getState().chats.find((c) => c.id === chatId);
  const msg = chat?.msgs.find((m) => m.id === msgId);
  if (!chat || !msg?.pending?.length) return;
  const cmds = msg.pending;
  patchMsg(chatId, msgId, (m) => ({ ...m, pending: undefined }));
  if (!approved) { patchMsg(chatId, msgId, (m) => ({ ...m, events: [...(m.events || []), { type: "log", data: { text: "Kullanıcı komutu ATLADI." } }, { type: "done" }] })); return; }
  if (!begin(chatId)) return;
  const idx = chat.msgs.findIndex((m) => m.id === msgId);
  const prompt = idx > 0 ? chat.msgs[idx - 1].text : "";
  const prev: any[] = msg.events || [];
  try {
    await streamAgentSession({ operation: "run", prompt, approved: cmds as any, sandboxId: sandboxId() } as any, {
      signal: signal(),
      onEvent: (snap) => {
        const last: any = snap[snap.length - 1];
        const pend = last?.type === "await_approval" && Array.isArray(last.data?.commands) ? last.data.commands : undefined;
        const all = [...prev, ...snap];
        patchMsg(chatId, msgId, (m) => ({ ...m, events: all, pending: pend, text: agentFinalText(all) || m.text }));
      },
    });
  } catch (e: any) {
    if (!wasStopped()) patchMsg(chatId, msgId, (m) => ({ ...m, events: [...(m.events || []), { type: "error", message: String(e?.message || e) }, { type: "done" }] }));
  } finally { end(chatId); }
}
