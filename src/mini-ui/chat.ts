import { useSyncExternalStore } from "react";
import { executeMultiProviderChatStream, type AIMessage } from "@/services/aiProviderService";
import { addMsg, setLastText, popLast, patchChat, getState, newId, EFFORT_API } from "./store";

let busyId: string | null = null;
let stopped = false;
const subs = new Set<() => void>();
const setBusy = (id: string | null) => { busyId = id; subs.forEach((f) => f()); };
export const useBusy = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => busyId);
export const stopStreaming = () => { stopped = true; setBusy(null); };

export async function send(chatId: string, text: string) {
  const clean = text.trim();
  if (!clean || busyId) return;
  const { settings } = getState();
  const chat = getState().chats.find((c) => c.id === chatId);
  if (!chat) return;
  const history: AIMessage[] = [...chat.msgs, { id: "", role: "user" as const, text: clean, at: 0 }].map((m) => ({ role: m.role, content: m.text }));

  addMsg(chatId, { id: newId(), role: "user", text: clean, at: Date.now() });
  if (chat.msgs.length === 0) patchChat(chatId, (c) => ({ ...c, title: clean.replace(/\s+/g, " ").slice(0, 42) }));
  addMsg(chatId, { id: newId(), role: "assistant", text: "", at: Date.now() });

  stopped = false;
  setBusy(chatId);
  let acc = "";
  try {
    const res = await executeMultiProviderChatStream(history, settings.model, (d) => {
      if (stopped) return;
      acc += d;
      setLastText(chatId, acc);
    }, EFFORT_API[settings.effort]);
    if (!stopped) setLastText(chatId, (res?.text && res.text.length >= acc.length ? res.text : acc) || "…");
  } catch (e: any) {
    if (!stopped) {
      if (acc) setLastText(chatId, acc);
      else { popLast(chatId); addMsg(chatId, { id: newId(), role: "assistant", text: "Bir hata oluştu, lütfen tekrar dene. (" + String(e?.message || e).slice(0, 120) + ")", at: Date.now() }); }
    }
  } finally {
    if (busyId === chatId) setBusy(null);
  }
}

/** Son yanıtı silip aynı soruyu yeniden gönderir. */
export function retry(chatId: string) {
  const c = getState().chats.find((x) => x.id === chatId);
  if (!c || busyId) return;
  const lastUser = [...c.msgs].reverse().find((m) => m.role === "user");
  if (!lastUser) return;
  const idx = c.msgs.lastIndexOf(lastUser);
  patchChat(chatId, (x) => ({ ...x, msgs: x.msgs.slice(0, idx) }));
  send(chatId, lastUser.text);
}
