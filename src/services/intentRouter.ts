import { executeMultiProviderChat } from "./aiProviderService";

export type Intent = { think: boolean; search: boolean; agent: boolean };

const SYSTEM = `Sen bir niyet sınıflandırıcısısın. Kullanıcının mesajını oku ve YALNIZCA şu JSON'u döndür:
{"think": boolean, "search": boolean, "agent": boolean}
- think: cevap çok adımlı akıl yürütme, matematik, mantık, karmaşık kod/algoritma, derin analiz veya dikkatli planlama gerektiriyorsa true. Selamlaşma, sohbet, basit bilgi ve kısa istekler için false.
- search: cevap güncel/değişen bilgiye (haber, fiyat, skor, hava, yeni çıkan ürün/model, bugünkü olaylar, belirli bir kişi/şirketin son durumu) dayanıyorsa true. Zamansız bilgi, yaratıcı yazı, kod, sohbet için false.
- agent: kullanıcı senden bilgisayarda bir İŞ yapmanı istiyorsa true: dosya/proje/site/uygulama/oyun oluşturma veya düzenleme, kod çalıştırma, terminal, paket kurma, zip/apk derleme. Soru-cevap, sohbet, açıklama, kısa kod örneği, çeviri, yazı, öneri için false.
Başka hiçbir şey yazma.`;

/** Mini Otomatik: mesajı yapay zekâya sınıflandırtır; hata olursa hızlı yanıta düşer. */
export async function detectIntent(text: string): Promise<Intent> {
  const fallback: Intent = { think: false, search: false, agent: false };
  try {
    const res = await executeMultiProviderChat(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: text.slice(0, 1200) },
      ] as any,
      { preferredProvider: "fast", timeoutMs: 2000, plain: true }
    );
    const m = String((res as any)?.text || "").match(/\{[^{}]*\}/);
    if (!m) return fallback;
    const j = JSON.parse(m[0]);
    return { think: j.think === true, search: j.search === true, agent: j.agent === true };
  } catch {
    return fallback;
  }
}
