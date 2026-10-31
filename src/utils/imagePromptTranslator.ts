/**
 * Görsel promptunu İngilizceye çevirir. Sözlük / anahtar kelime / zorla eklenen "8k, photorealistic" YOK:
 * kullanıcının konusu, stili (kil animasyon, suluboya...) ve ayrıntıları aynen korunur.
 */
import { executeMultiProviderChat } from "@/services/aiProviderService";

const SYSTEM =
  "You translate image prompts into English for a text-to-image model. Keep EVERY subject, detail, art style/medium " +
  "(e.g. claymation, watercolor, photo), color, clothing, mood and setting exactly as the user described. " +
  "Do NOT add new subjects and do NOT add generic quality tags such as 8k, photorealistic or cinematic unless the user asked. " +
  "Output ONLY the English prompt on one line, no quotes, no explanation.";

export async function translateAndEnhanceImagePrompt(rawPrompt: string): Promise<string> {
  const text = rawPrompt.trim();
  if (!text) return "beautiful artwork";
  try {
    const res = await executeMultiProviderChat(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: text },
      ] as any,
      { preferredProvider: "fast", timeoutMs: 8000, plain: true }
    );
    const out = String((res as any)?.text || "").split("\n")[0].replace(/^["'`]+|["'`]+$/g, "").trim();
    if (out.length > 2) return out;
  } catch {}
  try {
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=tr|en`, { signal: AbortSignal.timeout(3000) });
    const t = (await r.json())?.responseData?.translatedText;
    if (t && String(t).trim()) return String(t).trim();
  } catch {}
  return text;
}
