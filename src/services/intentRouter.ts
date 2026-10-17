import { executeMultiProviderChat } from "./aiProviderService";

export type Intent = { think: boolean; search: boolean };

const SYSTEM = `Sen bir niyet sınıflandırıcısısın. Kullanıcının mesajını oku ve YALNIZCA şu JSON'u döndür:
{"think": boolean, "search": boolean}
- think: cevap çok adımlı akıl yürütme, matematik, mantık, karmaşık kod/algoritma, derin analiz veya dikkatli planlama gerektiriyorsa true. Selamlaşma, sohbet, basit bilgi ve kısa istekler için false.
- search: cevap güncel/değişen bilgiye (haber, fiyat, skor, hava, yeni çıkan ürün/model, bugünkü olaylar, belirli bir kişi/şirketin son durumu) dayanıyorsa true. Zamansız bilgi, yaratıcı yazı, kod, sohbet için false.
Başka hiçbir şey yazma.`;

/** Mini Otomatik: mesajı yapay zekâya sınıflandırtır; hata olursa hızlı yanıta düşer. */
export async function detectIntent(text: string): Promise<Intent> {
  const fallback: Intent = { think: false, search: false };
  try {
    const res = await executeMultiProviderChat(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: text.slice(0, 1200) },
      ] as any,
      { preferredProvider: "fast", timeoutMs: 2500, plain: true }
    );
    const m = String((res as any)?.text || "").match(/\{[^{}]*\}/);
    if (!m) return fallback;
    const j = JSON.parse(m[0]);
    return { think: j.think === true, search: j.search === true };
  } catch {
    return fallback;
  }
}
