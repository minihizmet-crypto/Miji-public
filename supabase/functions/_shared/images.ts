// supabase/functions/_shared/images.ts
//
// GERÇEK görsel üretimi ve GERÇEK kullanımı.
// Model "bir hero görseli koydum" diyemez — dosya diskte yoksa fonksiyon hata verir.
//
// Akış:
//   1. generateImage()  -> model API'sinden base64 PNG/JPEG döner
//   2. Supabase Storage'a yüklenir (kalıcı, CDN URL)
//   3. Sandbox'a src/assets/<slot>.jpg olarak yazılır (build'e girer)
//   4. verifyImagesUsed() -> kaynak kodda import edilmiş mi diye GERÇEKTEN kontrol eder
//
// placeholder.svg, unsplash linki, "via.placeholder" YASAK — assertNoPlaceholders() patlatır.

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export type ImageRequest = {
  slot: string; // "hero", "about-team", "product-1"
  prompt: string;
  aspect: "16:9" | "1:1" | "4:3" | "3:4";
  transparent?: boolean;
};

export type GeneratedImage = {
  slot: string;
  /** sandbox içindeki yol, kodda import edilecek */
  filePath: string;
  /** kalıcı CDN url — og:image ve DB kayıtları için */
  publicUrl: string;
  bytes: number;
  mime: string;
};

const SIZES: Record<ImageRequest["aspect"], { w: number; h: number }> = {
  "16:9": { w: 1536, h: 864 },
  "1:1": { w: 1024, h: 1024 },
  "4:3": { w: 1280, h: 960 },
  "3:4": { w: 960, h: 1280 },
};

/** Görselin siteye uyması için prompt'a stil çerçevesi ekler. Jenerik AI look'u engeller. */
function framePrompt(req: ImageRequest, design: { vibe: string; primary_hex: string }): string {
  return [
    req.prompt,
    `Visual direction: ${design.vibe}.`,
    `Accent color present in the scene: ${design.primary_hex}.`,
    "Photographic or editorial quality, natural lighting, real depth of field.",
    "No text, no watermark, no logo, no UI mockup, no purple-indigo gradient, no stock-photo smiles.",
    req.transparent ? "Subject isolated on a solid white background." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Gerçek üretim. Başarısızsa THROW eder — sessizce placeholder koymaz.
 */
export async function generateImage(opts: {
  req: ImageRequest;
  design: { vibe: string; primary_hex: string };
  apiKey: string;
  baseUrl?: string;
  model?: string;
}): Promise<{ base64: string; mime: string }> {
  const base = opts.baseUrl ?? "https://api.openai.com/v1";
  const model = opts.model ?? "gpt-image-1";
  const size = SIZES[opts.req.aspect];

  const res = await fetch(`${base}/images/generations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` },
    body: JSON.stringify({
      model,
      prompt: framePrompt(opts.req, opts.design),
      size: `${size.w}x${size.h}`,
      n: 1,
      // Görsel üretimi dakikalarca sürebilir. Timeout KOYMA.
    }),
  });

  if (!res.ok) {
    throw new Error(`image ${opts.req.slot} ${res.status}: ${(await res.text()).slice(0, 1500)}`);
  }
  const json = await res.json();
  const b64 = json?.data?.[0]?.b64_json;
  if (typeof b64 !== "string" || b64.length < 1000) {
    throw new Error(`image ${opts.req.slot}: boş yanıt`);
  }
  return { base64: b64, mime: opts.req.transparent ? "image/png" : "image/jpeg" };
}

/** Storage'a yükler, kalıcı public URL döner. */
export async function persistImage(opts: {
  db: SupabaseClient;
  projectId: string;
  slot: string;
  base64: string;
  mime: string;
  bucket?: string;
}): Promise<{ publicUrl: string; bytes: Uint8Array }> {
  const bucket = opts.bucket ?? "project-assets";
  const bytes = Uint8Array.from(atob(opts.base64), (c) => c.charCodeAt(0));
  const ext = opts.mime === "image/png" ? "png" : "jpg";
  const path = `${opts.projectId}/${opts.slot}-${Date.now()}.${ext}`;

  const { error } = await opts.db.storage
    .from(bucket)
    .upload(path, bytes, { contentType: opts.mime, upsert: true });
  if (error) throw new Error(`storage upload ${opts.slot}: ${error.message}`);

  const { data } = opts.db.storage.from(bucket).getPublicUrl(path);
  return { publicUrl: data.publicUrl, bytes };
}

/**
 * Tüm spec görsellerini üretir, sandbox'a yazar, DB'ye kaydeder.
 * Bir tanesi bile üretilemezse hangisinin patladığını içeren hata fırlatır.
 */
export async function buildProjectImages(opts: {
  db: SupabaseClient;
  projectId: string;
  requests: ImageRequest[];
  design: { vibe: string; primary_hex: string };
  apiKey: string;
  baseUrl?: string;
  model?: string;
  writeBinary: (path: string, bytes: Uint8Array) => Promise<void>;
  onProgress?: (e: { slot: string; phase: "start" | "done"; url?: string }) => void;
}): Promise<GeneratedImage[]> {
  const out: GeneratedImage[] = [];
  const failures: string[] = [];

  for (const req of opts.requests) {
    opts.onProgress?.({ slot: req.slot, phase: "start" });
    try {
      const gen = await generateImage({
        req,
        design: opts.design,
        apiKey: opts.apiKey,
        baseUrl: opts.baseUrl,
        model: opts.model,
      });
      const { publicUrl, bytes } = await persistImage({
        db: opts.db,
        projectId: opts.projectId,
        slot: req.slot,
        base64: gen.base64,
        mime: gen.mime,
      });

      const ext = gen.mime === "image/png" ? "png" : "jpg";
      const filePath = `src/assets/${req.slot}.${ext}`;
      await opts.writeBinary(filePath, bytes);

      await opts.db.from("project_assets").upsert(
        {
          project_id: opts.projectId,
          slot: req.slot,
          file_path: filePath,
          public_url: publicUrl,
          prompt: req.prompt,
          bytes: bytes.length,
        },
        { onConflict: "project_id,slot" },
      );

      out.push({ slot: req.slot, filePath, publicUrl, bytes: bytes.length, mime: gen.mime });
      opts.onProgress?.({ slot: req.slot, phase: "done", url: publicUrl });
    } catch (e) {
      failures.push(`${req.slot}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (failures.length > 0) {
    throw new Error(`Görsel üretimi başarısız:\n${failures.join("\n")}`);
  }
  return out;
}

/**
 * Modele verilecek talimat: dosyalar zaten diskte, import et.
 * Bu metni planner prompt'una ekle.
 */
export function imageUsageInstruction(images: GeneratedImage[]): string {
  if (images.length === 0) return "";
  return [
    "AŞAĞIDAKİ GÖRSELLER ZATEN ÜRETİLDİ VE DİSKTE VAR. Hepsini kullan:",
    ...images.map((i) => `- ${i.filePath}  (import ${i.slot.replace(/\W/g, "_")} from "@/assets/${i.filePath.split("/").pop()}")`),
    "Kurallar: her görseli ES6 import ile kullan, <img src={degisken}>. Anlamlı alt metni yaz.",
    "placeholder.svg, unsplash.com, picsum.photos, via.placeholder KULLANMA.",
    `og:image için mutlak URL: ${images[0].publicUrl}`,
  ].join("\n");
}

const BANNED = [
  "placeholder.svg",
  "via.placeholder",
  "picsum.photos",
  "images.unsplash.com",
  "source.unsplash",
  "dummyimage.com",
  "lorempixel",
];

/** Kod tabanında sahte görsel var mı — gerçekten dosyaları tarar. */
export function assertNoPlaceholders(files: Array<{ path: string; content: string }>): void {
  const hits: string[] = [];
  for (const f of files) {
    if (!/\.(tsx?|jsx?|html|css)$/.test(f.path)) continue;
    for (const bad of BANNED) {
      if (f.content.includes(bad)) hits.push(`${f.path} -> ${bad}`);
    }
  }
  if (hits.length > 0) {
    throw new Error(`Sahte görsel tespit edildi, gerçek asset kullanılmalı:\n${hits.join("\n")}`);
  }
}

/** Üretilen her görsel gerçekten import edilmiş mi? Edilmemişse modele geri bildirilir. */
export function verifyImagesUsed(
  images: GeneratedImage[],
  files: Array<{ path: string; content: string }>,
): { ok: boolean; unused: string[] } {
  const src = files
    .filter((f) => /\.(tsx?|jsx?)$/.test(f.path))
    .map((f) => f.content)
    .join("\n");
  const unused = images
    .filter((i) => !src.includes(i.filePath.split("/").pop()!))
    .map((i) => i.filePath);
  return { ok: unused.length === 0, unused };
}
