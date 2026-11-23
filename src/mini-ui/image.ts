/** Görseli sunucunun 256 KB kapısına sığacak şekilde küçültür (JPEG, en fazla ~90 KB data URL). */
export const IMG_TARGET = 90_000;

const readDataUrl = (f: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(f); });

async function decode(f: Blob): Promise<{ w: number; h: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void } | null> {
  try {
    if (typeof createImageBitmap === "function") {
      const bmp = await createImageBitmap(f);
      return { w: bmp.width, h: bmp.height, draw: (c, w, h) => c.drawImage(bmp, 0, 0, w, h) };
    }
  } catch {}
  try {
    const url = URL.createObjectURL(f);
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("decode")); i.src = url; });
    URL.revokeObjectURL(url);
    return { w: img.naturalWidth || img.width, h: img.naturalHeight || img.height, draw: (c, w, h) => c.drawImage(img, 0, 0, w, h) };
  } catch { return null; }
}

export async function compressImage(f: File, target = IMG_TARGET): Promise<string> {
  const original = await readDataUrl(f);
  if (original.length <= target) return original;
  const dec = await decode(f);
  const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
  const ctx = canvas?.getContext?.("2d") as CanvasRenderingContext2D | null | undefined;
  if (!dec || !canvas || !ctx) throw new Error("Görsel küçültülemedi (bu tarayıcı desteklemiyor)");
  let side = Math.min(1280, Math.max(dec.w, dec.h));
  for (let attempt = 0; attempt < 8; attempt++) {
    const k = side / Math.max(dec.w, dec.h);
    canvas.width = Math.max(1, Math.round(dec.w * Math.min(1, k)));
    canvas.height = Math.max(1, Math.round(dec.h * Math.min(1, k)));
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    dec.draw(ctx, canvas.width, canvas.height);
    for (const q of [0.78, 0.65, 0.5]) {
      const out = canvas.toDataURL("image/jpeg", q);
      if (out.length <= target) return out;
    }
    side = Math.round(side * 0.75);
    if (side < 240) break;
  }
  throw new Error("Görsel çok büyük, yeterince küçültülemedi");
}
