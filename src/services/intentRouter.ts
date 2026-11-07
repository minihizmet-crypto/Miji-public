import { executeMultiProviderChat } from "./aiProviderService";
import { shouldForceArtifactToolIntent } from "../../lib/agent-intent.mjs";

export type Intent = { think: boolean; search: boolean; agent: boolean; desktop: boolean };

// Kelime listesi / regex YOK: niyeti yapay zekâ belirler.
const SYSTEM = `Sen bir niyet sınıflandırıcısısın. Kullanıcının mesajını oku ve YALNIZCA şu JSON'u döndür:
{"think": boolean, "search": boolean, "agent": boolean, "desktop": boolean}
- think: cevap çok adımlı akıl yürütme, matematik, mantık, karmaşık kod/algoritma, derin analiz veya dikkatli planlama gerektiriyorsa true. Selamlaşma, sohbet, basit bilgi ve kısa istekler için false.
- search: cevap güncel/değişen bilgiye (haber, fiyat, skor, hava, yeni çıkan ürün/model, bugünkü olaylar, belirli bir kişi/şirketin son durumu) dayanıyorsa true. Zamansız bilgi, yaratıcı yazı, kod, sohbet için false.
- agent: kullanıcı senden bilgisayarda bir İŞ yapmanı istiyorsa true: dosya/proje/site/uygulama/oyun oluşturma veya düzenleme, kod çalıştırma, terminal, paket kurma, zip/apk derleme. Gmail, Drive veya YouTube verisini okuma/arama/özetleme (bağlı hesaplar) ile harita işleri (yer arama, yakındaki yerler, yol tarifi) de agent=true, desktop=false. Masaüstünü/tarayıcıyı/bir uygulamayı AÇMA, ekran görüntüsü alma, ekrana bakma, tıklama/yazma gibi masaüstü (GUI) işleri de agent=true. Soru-cevap, sohbet, bir şeyi açıklama, kısa kod örneği, çeviri, yazı, öneri için false.
- desktop: yalnızca agent=true ve iş GRAFİK ARAYÜZ gerektiriyorsa true (masaüstünde uygulama/tarayıcı açma, tıklama, form doldurma, ekran görüntüsü alma, ekrana bakma). Web sitesi/uygulama/oyun/arayüz YAPMA işlerinde de true (sonuç tarayıcıda açılıp gözle doğrulanır). Saf terminal/dosya/kod işleri için false. "masaüstü" kelimesinin yalnızca geçmesi (klasör yolu, tarif, kavram, konu) desktop=true yapmaz.
- Kitap, rapor, ödev veya başka bir içeriğin indirilebilir dosya olarak hazırlanması; PDF/DOCX/EPUB/ZIP üretme veya paylaşma agent=true'dur. Yalnızca sohbet içine yazı yazma agent=false'tur. Kısa "başla/devam/tamam/olur/evet" yanıtları, önceki konuşmada dosya/iş vaadi varsa o işi devralır.
Mesajın başında [Önceki konuşma] varsa onu bağlam olarak kullan: "yap", "devam", "evet", "olur", "tamam" gibi kısa cevaplar bir önceki istekten/teklifden ayrı düşünülmez, onun niyetini taşır.
Örnekler:
"masaüstünü aç" → {"think":false,"search":false,"agent":true,"desktop":true}
"ekran görüntüsü al" → {"think":false,"search":false,"agent":true,"desktop":true}
"bana bir portfolyo sitesi yap" → {"think":false,"search":false,"agent":true,"desktop":true}
"python ile 100'e kadar asalları yazdır ve çalıştır" → {"think":false,"search":false,"agent":true,"desktop":false}
"yakınımdaki kafeleri göster" → {"think":false,"search":false,"agent":true,"desktop":false}
"son e-postalarıma bak" → {"think":false,"search":false,"agent":true,"desktop":false}
"masaüstü nedir?" → {"think":false,"search":false,"agent":false,"desktop":false}
"merhaba" → {"think":false,"search":false,"agent":false,"desktop":false}
Başka hiçbir şey yazma.`;

/** Mini Otomatik: mesajı yapay zekâya sınıflandırtır; hata olursa güvenli varsayılan = sohbet. */
export async function detectIntent(text: string, context?: string): Promise<Intent> {
  const fallback: Intent = { think: false, search: false, agent: false, desktop: false };
  if (shouldForceArtifactToolIntent(text, context)) {
    return { think: false, search: false, agent: true, desktop: false };
  }
  try {
    const res = await executeMultiProviderChat(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: (context ? `[Önceki konuşma]\n${context}\n\n[Yeni mesaj]\n` : "") + text.slice(0, 1200) },
      ] as any,
      { preferredProvider: "fast", timeoutMs: 4500, plain: true }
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
