/** Görsel üretimi artık yalnızca sunucu proxy'sinden yapılır; anahtarlar browser'a girmez. */
export async function generateImageWithStableHorde(promptText: string): Promise<string> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ task: "image", prompt: promptText.trim() || "beautiful artwork, high detail" }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.url) throw new Error(data?.error || "Görsel sağlayıcısı şu anda gecikmeli.");
  return data.url;
}
