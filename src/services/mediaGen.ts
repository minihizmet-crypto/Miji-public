// Görüntü ve müzik üretimi: istem temizleme (yapay zekâ), sunucu çağrıları, kapak/görsel küçültme.
import { executeMultiProviderChat } from "./aiProviderService";
import { putBlob } from "@/lib/blobStore";
import { IMAGE_STYLES, MUSIC_LENGTHS, type MusicLength, type MusicVocal } from "@/lib/mediaPresets";

const ask = async (system: string, user: string, timeoutMs = 15000): Promise<string> => {
  const res = await executeMultiProviderChat(
    [{ role: "system", content: system }, { role: "user", content: user }] as any,
    { preferredProvider: "fast", timeoutMs, plain: true }
  );
  return String((res as any)?.text || "");
};

/** Blob'u küçültüp kalıcı saklanabilir JPEG data URL'ye çevirir. */
export async function toDataUrl(blob: Blob, max = 768, quality = 0.82): Promise<string> {
  try {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", quality);
  } catch {
    return await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => rej(r.error);
      r.readAsDataURL(blob);
    });
  }
}

/* ───────────────────────── GÖRÜNTÜ ───────────────────────── */

const IMAGE_SYSTEM =
  "You write prompts for a text-to-image model. Translate the user's request into fluent English and keep EVERY subject, detail, " +
  "color, clothing, mood and setting. If a STYLE is given, weave it in naturally. Do not add new subjects and do not add generic " +
  "quality tags (8k, photorealistic) unless asked. Output ONLY the final English prompt on one line.";

export async function generateImage(opts: { text: string; styleId?: string | null; ratio: string; signal?: AbortSignal }): Promise<{ dataUrl: string; prompt: string }> {
  const style = IMAGE_STYLES.find((s) => s.id === opts.styleId);
  let prompt = opts.text.trim();
  try {
    const out = (await ask(IMAGE_SYSTEM, `REQUEST: ${opts.text.trim()}${style ? `\nSTYLE: ${style.prompt}` : ""}`, 12000)).split("\n")[0].replace(/^["'`]+|["'`]+$/g, "").trim();
    if (out.length > 3) prompt = out;
    else if (style) prompt = `${prompt}, ${style.prompt}`;
  } catch {
    if (style) prompt = `${prompt}, ${style.prompt}`;
  }
  const seed = Math.floor(Math.random() * 1_000_000);
  const res = await fetch(`/api/image?${new URLSearchParams({ prompt, ratio: opts.ratio, seed: String(seed) })}`, { signal: opts.signal });
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !type.startsWith("image/")) {
    let msg = "Şu an görsel üretilemedi. Biraz sonra tekrar dene.";
    try { const j = await res.json(); if (j?.error) msg = String(j.error); } catch { /* json değil */ }
    throw new Error(msg);
  }
  return { dataUrl: await toDataUrl(await res.blob(), 1024), prompt };
}

/* ───────────────────────── MÜZİK ───────────────────────── */

export type MusicSpec = { title: string; style: string; lyrics: string; bpm: number | null; key: string | null; language: string; instrumental: boolean };

const MUSIC_SYSTEM = `Sen bir müzik prodüksiyon asistanısın. Kullanıcının serbest metin isteğini YALNIZCA şu JSON'a çevir:
{"title": string, "style": string, "lyrics": string, "bpm": number|null, "key": string|null, "language": string, "instrumental": boolean}
Kurallar:
- style: İngilizce, virgülle ayrılmış etiketler (tür, ruh hali, enstrümanlar, vokal tipi, tempo hissi). BPM, tonalite, süre, ses kalitesi gibi TEKNİK ayrıntılar yalnızca bpm/key alanlarına ve style'a gider.
- lyrics: YALNIZCA seslendirilecek söz metni, [Verse 1] / [Chorus] / [Bridge] etiketleriyle. BPM, tür, enstrüman, süre, tonalite, "şarkı yap" ya da kullanıcının yönergeleri ASLA sözlere girmez. Kullanıcı söz verdiyse aynen koru; vermediyse konuya uygun özgün sözleri kullanıcının dilinde sen yaz.
- instrumental true ise lyrics boş string olmalı.
- language: vokal dili kodu (tr, en, es, ...), sözlerin diline göre.
- title: kısa, 2-5 kelime, kullanıcının dilinde.
Başka hiçbir şey yazma.`;

const stripTech = (s: string) =>
  s.split("\n").filter((l) => !/\b\d{2,3}\s*bpm\b/i.test(l) && !/^\s*(bpm|tempo|tonalite|key|style|tür|süre)\s*[:=]/i.test(l)).join("\n").trim();

export async function buildMusicSpec(text: string, s: { vocal: MusicVocal; genre: string | null }): Promise<MusicSpec> {
  const constraints = [
    s.genre ? `Zorunlu tür: ${s.genre}` : "",
    s.vocal === "instrumental" ? "Sözlü ayarı: ENSTRÜMANTAL (vokal yok, lyrics boş)" : s.vocal === "vocal" ? "Sözlü ayarı: VOKALLİ (mutlaka söz olsun)" : "Sözlü ayarı: isteğe göre karar ver",
  ].filter(Boolean).join("\n");
  let spec: Partial<MusicSpec> = {};
  try {
    const raw = await ask(MUSIC_SYSTEM, `${text}\n\n[Ayarlar]\n${constraints}`, 20000);
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) spec = JSON.parse(m[0]);
  } catch { /* yedek aşağıda */ }
  const instrumental = s.vocal === "instrumental" ? true : s.vocal === "vocal" ? false : spec.instrumental === true;
  let style = String(spec.style || "").trim() || text.slice(0, 300);
  if (s.genre && !style.toLowerCase().includes(s.genre.toLowerCase())) style = `${s.genre}, ${style}`;
  return {
    title: String(spec.title || "").trim() || "Yeni parça",
    style,
    lyrics: instrumental ? "" : stripTech(String(spec.lyrics || "")),
    bpm: typeof spec.bpm === "number" ? spec.bpm : null,
    key: spec.key ? String(spec.key) : null,
    language: String(spec.language || "").trim() || "en",
    instrumental,
  };
}

export async function generateMusic(spec: MusicSpec, length: MusicLength, signal?: AbortSignal): Promise<Blob> {
  const duration = MUSIC_LENGTHS.find((l) => l.id === length)?.seconds || 90;
  const res = await fetch("/api/music", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ style: spec.style, lyrics: spec.lyrics, instrumental: spec.instrumental, duration, bpm: spec.bpm, key: spec.key, language: spec.language }),
    signal,
  });
  if (!res.ok || !res.body) {
    let msg = "Müzik servisi yanıt vermedi.";
    try { const j = await res.json(); if (j?.error) msg = String(j.error); } catch { /* json değil */ }
    throw new Error(msg);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      let ev: any;
      try { ev = JSON.parse(line); } catch { continue; }
      if (ev.type === "error") throw new Error(ev.error || "Müzik üretilemedi.");
      if (ev.type === "done") return await (await fetch(ev.audio)).blob();
    }
  }
  throw new Error("Müzik üretimi yarıda kesildi. Tekrar dene.");
}

export async function generateCover(title: string, style: string, signal?: AbortSignal): Promise<string | null> {
  try {
    const prompt = `Album cover art for a song, ${style.slice(0, 120)}, theme: ${title}, bold artistic illustration, no text, no letters`;
    const res = await fetch(`/api/image?${new URLSearchParams({ prompt, ratio: "1:1", seed: String(Math.floor(Math.random() * 1e6)) })}`, { signal });
    if (!res.ok || !(res.headers.get("content-type") || "").startsWith("image/")) return null;
    return await toDataUrl(await res.blob(), 512, 0.8);
  } catch {
    return null;
  }
}

export const saveAudio = putBlob;
