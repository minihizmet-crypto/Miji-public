import { executeMultiProviderChat } from "./aiProviderService";

async function ask(system: string, user: string, timeoutMs = 15000): Promise<string> {
  try {
    const res = await executeMultiProviderChat(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ] as any,
      { preferredProvider: "fast", timeoutMs, plain: true }
    );
    return String((res as any)?.text || "").trim();
  } catch {
    return "";
  }
}

/** İlk mesajlaşmadan kısa bir sohbet başlığı üretir (3-5 kelime). */
export async function generateChatTitle(userText: string, assistantText: string): Promise<string> {
  const out = await ask(
    "Sohbete 2-5 kelimelik kısa, açıklayıcı bir Türkçe başlık ver. Yalnızca başlığı yaz; tırnak, nokta, emoji veya açıklama ekleme.",
    `Kullanıcı: ${userText.slice(0, 500)}\n\nAsistan: ${assistantText.slice(0, 500)}`,
    10000
  );
  const t = out.split("\n")[0].replace(/^["'“”‘’\s]+|["'“”‘’.\s]+$/g, "").slice(0, 60);
  return t.length >= 2 ? t : "";
}

const MEMORY_SYSTEM = `Sen bir yapay zekâ asistanının uzun süreli belleğini yöneten bir editörsün.
Sana mevcut bellek ve yeni bir konuşma turu verilecek. Belleği GÜNCELLE ve yalnızca yeni bellek metnini döndür.
Kurallar:
- Türkçe, madde işaretli ("- ") kısa satırlar.
- Kullanıcı hakkında kalıcı bilgileri koru: adı, işi, projeleri, tercihleri, hedefleri, kullandığı araçlar.
- Mevcut bilgi hâlâ doğruysa silme; çelişen eski bilgiyi yenisiyle değiştir.
- Son satır her zaman şu biçimde olsun: "- Son kalınan yer: <son konuşmada ne yapıldığı ve sıradaki adım, tek cümle>".
- Geçici, önemsiz ayrıntıları ve selamlaşmaları ekleme. Şifre, kart numarası, kimlik numarası gibi gizli verileri asla ekleme.
- Toplam 1800 karakteri geçme. Başka hiçbir şey yazma.`;

/** Mevcut belleği yeni konuşma turuyla birleştirip günceller. Başarısızsa boş döner. */
export async function summarizeIntoMemory(existing: string, userText: string, assistantText: string): Promise<string> {
  const out = await ask(
    MEMORY_SYSTEM,
    `MEVCUT BELLEK:\n${existing || "(boş)"}\n\nYENİ KONUŞMA:\nKullanıcı: ${userText.slice(0, 1500)}\n\nAsistan: ${assistantText.slice(0, 1500)}`,
    20000
  );
  if (!out || out.length < 10 || /^(üzgünüm|maalesef)/i.test(out)) return "";
  return out.slice(0, 2000);
}

/** Başka bir yapay zekâdan yapıştırılan bilgileri mevcut belleğe katar. */
export async function importIntoMemory(existing: string, pasted: string): Promise<string> {
  const out = await ask(
    MEMORY_SYSTEM.replace("yeni bir konuşma turu", "başka bir yapay zekâdan aktarılan kullanıcı bilgileri").replace(
      '- Son satır her zaman şu biçimde olsun: "- Son kalınan yer: <son konuşmada ne yapıldığı ve sıradaki adım, tek cümle>".',
      '- Mevcut belleğte "Son kalınan yer" satırı varsa onu koru.'
    ),
    `MEVCUT BELLEK:\n${(existing || "(boş)").slice(0, 1500)}\n\nAKTARILAN BİLGİLER:\n${pasted.slice(0, 5500)}`,
    30000
  );
  if (out && out.length >= 10) return out.slice(0, 2000);
  // Yapay zekâ ulaşılamazsa, aktarılan metni olduğu gibi (kısaltarak) ekle.
  const raw = pasted.trim().slice(0, 1800);
  return existing ? `${existing}\n${raw}`.slice(-2000) : raw;
}

export const MEMORY_EXPORT_PROMPT = `Bir yapay zekâ asistanından diğerine bağlam aktarmama yardımcı oluyorsun. Görevin, geçmişteki sohbetlerimizi inceleyerek benimle ilgili bildiklerini özetlemek.

Çıktıda lütfen birinci şahıs zamirlerini (ben, bana, beni, bende, benden, benim) kullanma; bunun yerine "Kullanıcı" de.

Şunları madde işaretli kısa satırlar halinde yaz:
- Adım, mesleğim, yaşadığım yer ve dil tercihlerim
- Üzerinde çalıştığım projeler ve hedeflerim
- Kullandığım araçlar, teknolojiler ve alışkanlıklarım
- Cevaplarda nasıl bir üslup, uzunluk ve biçim tercih ettiğim
- Sürekli tekrar eden konular ve ilgi alanlarım
- Şu anda yarım kalmış işler ve en son nerede kaldığım

Şifre, kart/kimlik numarası gibi gizli bilgileri yazma. Emin olmadığın şeyleri tahmin etme. Yalnızca özeti yaz.`;

/** Tek istekte hem sohbet başlığı (gerekirse) hem güncel bellek üretir — istek sayısını azaltır. */
export async function titleAndMemory(existing: string, userText: string, assistantText: string, needTitle: boolean): Promise<{ title: string; memory: string }> {
  const out = await ask(
    MEMORY_SYSTEM + (needTitle
      ? '\n\nÇIKTI BİÇİMİ (zorunlu):\nBAŞLIK: <2-5 kelimelik Türkçe sohbet başlığı>\nBELLEK:\n<güncel bellek metni>'
      : '\n\nÇIKTI BİÇİMİ (zorunlu):\nBELLEK:\n<güncel bellek metni>'),
    `MEVCUT BELLEK:\n${(existing || "(boş)").slice(0, 1500)}\n\nYENİ KONUŞMA:\nKullanıcı: ${userText.slice(0, 800)}\n\nAsistan: ${assistantText.slice(0, 800)}`,
    20000
  );
  if (!out) return { title: "", memory: "" };
  const tm = out.match(/BAŞLIK:\s*(.+)/i);
  const title = tm ? tm[1].replace(/^["'“”‘’\s]+|["'“”‘’.\s]+$/g, "").slice(0, 60) : "";
  const mm = out.match(/BELLEK:\s*([\s\S]*)$/i);
  const memory = (mm ? mm[1] : needTitle ? "" : out).trim().slice(0, 2000);
  return { title: title.length >= 2 ? title : "", memory: memory.length >= 10 ? memory : "" };
}
