// 🧠 Kalıcı Kullanıcı Hafızası (hesaba özel)
// ---------------------------------------------------------------------------
// Mini AI, her kullanıcı için ayrı bir "kalıcı bellek" tutar (kim olduğu,
// nerede kaldığı, kişisel tercihleri). Bu bellek:
//   - hesaba (user.id / email) göre ayrılır; misafir kendi alanında tutar.
//   - sohbet sırasında sistem promptuna enjekte edilir (AI "hatırlar").
//   - AI "[MEMORY]...[/MEMORY]" üretince otomatik güncellenir.
//   - Ayarlar > Kalıcı Hafıza ekranından elle düzenlenebilir.
// ---------------------------------------------------------------------------

function accountSuffix(user?: { id?: string; email?: string } | null): string {
  if (user?.id) return `user_${user.id}`;
  if (user?.email) return `user_${user.email}`;
  return "guest";
}

/** Bu hesabın bellek anahtarı (hesaba özel localStorage key). */
export function getMemoryKey(user?: { id?: string; email?: string } | null): string {
  return `mini_ai_memory_${accountSuffix(user)}`;
}

/** Bu hesabın kalıcı belleğini okur (yoksa boş). */
export function getUserMemory(user?: { id?: string; email?: string } | null): string {
  try {
    return (localStorage.getItem(getMemoryKey(user)) || "").trim();
  } catch {
    return "";
  }
}

/** Bu hesabın kalıcı belleğini yazar. */
export function setUserMemory(user: { id?: string; email?: string } | null, text: string): void {
  try {
    localStorage.setItem(getMemoryKey(user), text.trim());
  } catch { /* yoksay */ }
}

/** Bellekteki bir satıra yeni bir not ekler (AI'nın [MEMORY] çıktısı için). */
export function appendUserMemory(user: { id?: string; email?: string } | null, note: string): string {
  const cleaned = note.trim();
  if (!cleaned) return getUserMemory(user);
  const existing = getUserMemory(user);
  const updated = existing ? `${existing}\n- ${cleaned}` : `- ${cleaned}`;
  setUserMemory(user, updated);
  return updated;
}

/**
 * Belleği prompta uygun "hatırlatma" bloğuna çevirir.
 * Yalnızca Mini AI çekirdek modelleri (prompt alanlar) bu bloğu görür.
 */
export function buildMemoryPrompt(user?: { id?: string; email?: string } | null): string {
  const m = getMemoryForPrompt(user);
  if (!m) return "";
  return `\n\n[KULLANICI HAKKINDA KALICI BİLGİLER (önceki konuşmalardan hatırlanan):]\n${m}\nBu kullanıcının kim olduğunu ve nerede bıraktığını göz önünde bulundur. Kullanıcı yeni bir sohbette \"kaldığımız yerden devam edelim\" derse ya da önceki işle ilgili bir şey sorarsa, \"Son kalınan yer\" satırına göre işi doğal şekilde sürdür. Bu bloğu kullanıcıya asla olduğu gibi gösterme; sadece hatırlanan bilgiyi doğal cümleye dönüştür.`;
}


// ---------------------------------------------------------------------------
// Son konuşmalar günlüğü: yapay zekâ özeti başarısız olsa bile Mini yeni
// sohbette "kaldığımız yer"i ve söylediklerini bilsin diye her turda eklenir.
// ---------------------------------------------------------------------------
const RECENT_MAX = 6;

function recentKey(user?: { id?: string; email?: string } | null): string {
  return `mini_ai_recent_${accountSuffix(user)}`;
}

function readRecent(user?: { id?: string; email?: string } | null): { u: string; a: string }[] {
  try {
    const v = JSON.parse(localStorage.getItem(recentKey(user)) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Bir konuşma turunu kısaltarak günlüğe ekler. */
export function pushRecentTurn(user: { id?: string; email?: string } | null, userText: string, assistantText: string): void {
  const clip = (t: string, n: number) => String(t || "").replace(/\s+/g, " ").trim().slice(0, n);
  const u = clip(userText, 200);
  if (!u) return;
  try {
    const list = readRecent(user);
    list.push({ u, a: clip(assistantText, 120) });
    localStorage.setItem(recentKey(user), JSON.stringify(list.slice(-RECENT_MAX)));
  } catch { /* yoksay */ }
}

/** Prompta gidecek bellek: kalıcı bellek + son konuşmalar günlüğü. */
export function getMemoryForPrompt(user?: { id?: string; email?: string } | null): string {
  const mem = getUserMemory(user).slice(0, 1500);
  const recent = readRecent(user);
  if (!recent.length) return mem;
  const lines = recent.map((r) => `- Kullanıcı: "${r.u}"${r.a ? ` → Mini: "${r.a}"` : ""}`).join("\n");
  return `${mem ? mem + "\n\n" : ""}Son konuşmalar (en yenisi sonda; yeni sohbette kaldığımız yer buradan anlaşılır):\n${lines}`;
}
