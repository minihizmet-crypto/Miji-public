// Resimler sayfasındaki şablon kutuları için önizleme fotoğraflarını üretir (ImagineDraw AI).
// Derleme sırasında (prebuild) çalışır; sonuç public/templates/*.jpg olarak sitenin parçası olur.
// Anahtar yalnızca ortamdan okunur (IMAGINEDRAW_API_KEY); koda yazılmaz.
// Başarısız olursa derlemeyi ASLA bozmaz: kutu, görsel yoksa renk geçişiyle görünür.
// Zaten var olan dosyalar atlanır. Yerelde atlamak için: SKIP_TEMPLATES=1

import { mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "templates");
const ENDPOINT = "https://imaginedrawai.vercel.app/api/v1/images";

const ITEMS = [
  ["oyun-makinasi", "portrait photo of a smiling person in front of glowing neon arcade game machines, cinematic lighting, vibrant purple and pink colors"],
  ["kil", "claymation style character with round glasses and a wool sweater holding a coffee cup, cozy bookshelf background, soft warm light, handmade clay texture"],
  ["on-sira", "editorial fashion photo, stylish person sitting in the front row of a runway show, camera flashes in the background, black and white tones"],
  ["origami", "origami paper sculpture portrait of a person, sharp geometric folds, golden yellow paper, soft studio light"],
  ["ahsap", "hand carved wooden sculpture portrait of a bearded old sailor, detailed wood grain, museum lighting"],
  ["cizgi-roman", "comic book cover style illustration, young hero standing on a rooftop at night, bold ink lines, halftone dots, blue and yellow"],
  ["suluboya", "watercolor painting of misty mountains and a calm lake, soft pastel colors, paper texture"],
];

function findImageRef(node, depth = 0) {
  if (depth > 5 || node == null) return null;
  if (typeof node === "string") return /^(data:image\/|https?:\/\/)/i.test(node) ? node : null;
  if (Array.isArray(node)) {
    for (const i of node) {
      const f = findImageRef(i, depth + 1);
      if (f) return f;
    }
    return null;
  }
  if (typeof node === "object") {
    for (const v of Object.values(node)) {
      const f = findImageRef(v, depth + 1);
      if (f) return f;
    }
  }
  return null;
}

async function generate(key, prompt) {
  const url = `${ENDPOINT}?${new URLSearchParams({ apikey: key, prompt, dimensions: "3:4", steps: "10", image: "1" })}`;
  const r = await fetch(url, { headers: { Accept: "image/*, application/json" }, signal: AbortSignal.timeout(60_000) });
  const type = r.headers.get("content-type") || "";
  if (r.ok && type.startsWith("image/")) return Buffer.from(await r.arrayBuffer());
  const text = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const ref = findImageRef(JSON.parse(text));
  if (!ref) throw new Error("yanıtta görsel yok");
  const m = /^data:image\/[a-z+]+;base64,(.+)$/is.exec(ref);
  if (m) return Buffer.from(m[1], "base64");
  const img = await fetch(ref, { signal: AbortSignal.timeout(30_000) });
  if (!img.ok) throw new Error(`indirme ${img.status}`);
  return Buffer.from(await img.arrayBuffer());
}

async function exists(f) {
  try {
    return (await stat(f)).size > 2000;
  } catch {
    return false;
  }
}

async function main() {
  if (process.env.SKIP_TEMPLATES === "1") return console.log("[templates] atlandı (SKIP_TEMPLATES=1)");
  const key = String(process.env.IMAGINEDRAW_API_KEY || "").trim();
  if (!key) return console.log("[templates] IMAGINEDRAW_API_KEY yok, atlandı");
  await mkdir(OUT, { recursive: true });
  let ok = 0;
  for (const [id, prompt] of ITEMS) {
    const file = path.join(OUT, `${id}.jpg`);
    if (await exists(file)) {
      ok++;
      continue;
    }
    let done = false;
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      try {
        const buf = await generate(key, prompt);
        if (buf.length < 2000) throw new Error("çok küçük yanıt");
        await writeFile(file, buf);
        done = true;
        ok++;
        console.log(`[templates] ${id} ✓ (${Math.round(buf.length / 1024)} KB)`);
      } catch (e) {
        console.log(`[templates] ${id} ✗ ${String(e?.message || e).slice(0, 80)}`);
        await new Promise((r) => setTimeout(r, 4000));
      }
    }
  }
  console.log(`[templates] ${ok}/${ITEMS.length} hazır`);
}

main().catch((e) => console.log("[templates] hata (yok sayıldı):", String(e?.message || e)));
