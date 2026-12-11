import { generateImage } from "@/services/mediaGen";
import { addMsg, getState, newId, patchChat, patchMsg } from "./store";
import { begin, end, signal, wasStopped } from "./busy";
import { toast } from "sonner";
import { DAILY_FREE_CREDITS, getDailyCredits, refundDailyCredits, reserveDailyCredits, settleDailyCredits, MAX_MESSAGE_CREDITS } from "./credits";

/** "Görüntü oluştur": isteği sohbete yazar, görseli üretip mesajın içine koyar. */
async function generateInChatUncharged(chatId: string, text: string): Promise<string> {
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

/** Image generation uses the upper end of the published 5–20 credit range. */
export async function generateInChat(chatId: string, text: string): Promise<string> {
  if (!text.trim()) return "";
  const reservation = reserveDailyCredits(MAX_MESSAGE_CREDITS);
  if (!reservation) {
    const balance = getDailyCredits().balance;
    toast.error("Bugünkü kredi bakiyen yetersiz", {
      description: `Görsel üretimi ${MAX_MESSAGE_CREDITS} kredi. Kalan ${balance}; günlük ${DAILY_FREE_CREDITS} kredin her gün yenilenir.`,
    });
    return "";
  }

  try {
    const result = await generateInChatUncharged(chatId, text);
    if (result === "Görsel hazır.") settleDailyCredits(reservation);
    else refundDailyCredits(reservation);
    return result;
  } catch (error) {
    refundDailyCredits(reservation);
    throw error;
  }
}
