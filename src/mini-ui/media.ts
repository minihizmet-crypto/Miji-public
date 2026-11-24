import { generateImage } from "@/services/mediaGen";
import { addMsg, getState, newId, patchChat, patchMsg } from "./store";
import { begin, end, signal, wasStopped } from "./busy";

/** "Görüntü oluştur": isteği sohbete yazar, görseli üretip mesajın içine koyar. */
export async function generateInChat(chatId: string, text: string): Promise<string> {
  const clean = text.trim();
  const chat = getState().chats.find((c) => c.id === chatId);
  if (!clean || !chat || !begin(chatId)) return "";
  addMsg(chatId, { id: newId(), role: "user", text: clean, at: Date.now() });
  if (chat.msgs.length === 0 && (!chat.title || chat.title === "Yeni sohbet")) patchChat(chatId, (c) => ({ ...c, title: ("Görsel: " + clean).replace(/\s+/g, " ").slice(0, 42) }));
  const aid = newId();
  addMsg(chatId, { id: aid, role: "assistant", text: "", at: Date.now(), status: "Görsel üretiliyor…" });
  let out = "";
  try {
    const r = await generateImage({ text: clean, ratio: "1:1", signal: signal() });
    if (wasStopped()) return "";
    out = "Görsel hazır.";
    patchMsg(chatId, aid, (m) => ({ ...m, text: out, status: undefined, media: [{ kind: "image", src: r.dataUrl, title: r.prompt }] }));
  } catch (e: any) {
    if (wasStopped()) return "";
    out = String(e?.message || "Şu an görsel üretilemedi. Biraz sonra tekrar dene.");
    patchMsg(chatId, aid, (m) => ({ ...m, text: out, status: undefined }));
  } finally { end(chatId); }
  return out;
}
