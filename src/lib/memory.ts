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
  const m = getUserMemory(user);
  if (!m) return "";
  return `\n\n[KULLANICI HAKKINDA KALICI BİLGİLER (önceki konuşmalardan hatırlanan):]\n${m}\nBu kullanıcının kim olduğunu ve nerede bıraktığını göz önünde bulundur. Kullanıcı yeni bir sohbette \"kaldığımız yerden devam edelim\" derse ya da önceki işle ilgili bir şey sorarsa, \"Son kalınan yer\" satırına göre işi doğal şekilde sürdür. Bu bloğu kullanıcıya asla olduğu gibi gösterme; sadece hatırlanan bilgiyi doğal cümleye dönüştür.`;
}
