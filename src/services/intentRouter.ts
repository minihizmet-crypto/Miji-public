import { executeMultiProviderChat } from "./aiProviderService";
import { shouldForceArtifactToolIntent } from "../../lib/agent-intent.mjs";

export type Intent = { think: boolean; search: boolean; agent: boolean; desktop: boolean };

// ── Hızlı keyword fallback — AI çağrısı yapmadan anında karar ver ──
const AGENT_KEYWORDS = /harita|yakın|yol tarifi|nerede|konum|café|kafe|restoran|market|eczane|youtube|video|arama|site yap|web yap|kod yaz|dosya|terminal|çalıştır|build|deploy|indir|yükle|zip|apk|proje|uygulama yap|oyun yap/i;
const SEARCH_KEYWORDS = /haber|son dakika|bugün|şu an|fiyat|dolar|euro|borsa|hava durumu|kaç lira|ne kadar|güncel/i;
const THINK_KEYWORDS = /neden|nasıl|açıkla|analiz|karşılaştır|fark|avantaj|dezavantaj|hesapla|matematik|algoritma/i;
const DESKTOP_KEYWORDS = /masaüstü|ekran görüntüsü|aç tarayıcı|tıkla|form doldur/i;

function keywordFallback(text: string): Intent | null {
  const t = text.toLowerCase();
  if (AGENT_KEYWORDS.test(t)) {
    return { think: false, search: false, agent: true, desktop: DESKTOP_KEYWORDS.test(t) };
  }
  if (SEARCH_KEYWORDS.test(t)) {
    return { think: THINK_KEYWORDS.test(t), search: true, agent: false, desktop: false };
  }
  return null;
}

const SYSTEM = `Sen bir niyet sınıflandırıcısısın. Kullanıcının mesajını oku ve YALNIZCA şu JSON'u döndür:
{"think": boolean, "search": boolean, "agent": boolean, "desktop": boolean}
- think: cevap çok adımlı akıl yürütme, matematik, mantık, karmaşık kod/algoritma, derin analiz veya dikkatli planlama gerektiriyorsa true. Selamlaşma, sohbet, basit bilgi ve kısa istekler için false.
- search: cevap güncel/değişen bilgiye (haber, fiyat, skor, hava, yeni çıkan ürün/model, bugünkü olaylar, belirli bir kişi/şirketin son durumu) dayanıyorsa true. Zamansız bilgi, yaratıcı yazı, kod, sohbet için false.
- agent: kullanıcı senden bilgisayarda bir İŞ yapmanı istiyorsa true: dosya/proje/site/uygulama/oyun oluşturma veya düzenleme, kod çalıştırma, terminal, paket kurma, zip/apk derleme. Gmail, Drive veya YouTube verisini okuma/arama/özetleme (bağlı hesaplar) ile harita işleri (yer arama, yakındaki yerler, yol tarifi) de agent=true, desktop=false. Masaüstünü/tarayıcıyı/bir uygulamayı AÇMA, ekran görüntüsü alma, ekrana bakma, tıklama/yazma gibi masaüstü (GUI) işleri de agent=true. Soru-cevap, sohbet, bir şeyi açıklama, kısa kod örneği, çeviri, yazı, öneri için false.
- desktop: yalnızca agent=true ve iş GRAFİK ARAYÜZ gerektiriyorsa true.
Başka hiçbir şey yazma.`;

export async function detectIntent(text: string, context?: string): Promise<Intent> {
  const fallback: Intent = { think: false, search: false, agent: false, desktop: false };
  if (shouldForceArtifactToolIntent(text, context)) {
    return { think: false, search: false, agent: true, desktop: false };
  }

  // Önce keyword fallback dene - AI çağrısı yapmadan anında
  const quick = keywordFallback(text);
  if (quick) return quick;

  // AI ile sınıflandır - timeout 8s (eskiden 4.5s, çok kısaydı)
  try {
    const res = await executeMultiProviderChat(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: (context ? `[Önceki konuşma]\n${context}\n\n[Yeni mesaj]\n` : "") + text.slice(0, 1200) },
      ] as any,
      { preferredProvider: "fast", timeoutMs: 8000, plain: true }
    );
    const m = String((res as any)?.text || "").match(/\{[^{}]*\}/);
    if (!m) return fallback;
    const j = JSON.parse(m[0]);
    const agent = j.agent === true;
    return { think: j.think === true, search: j.search === true, agent, desktop: agent && j.desktop === true };
  } catch {
    return fallback;
  }
}
