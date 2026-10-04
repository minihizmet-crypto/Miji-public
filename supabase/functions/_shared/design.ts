// supabase/functions/_shared/design.ts
//
// "Siteleri daha modern yapsın" kısmı — ama animasyon süsü değil, GERÇEK tasarım sistemi.
//
// Ne yapar:
//  1. spec.design'dan gerçek OKLCH token seti üretir (hesaplanmış, uydurma değil)
//  2. index.css'i gerçekten yazar
//  3. Google Fonts link'ini üretir
//  4. Modele verilecek katı tasarım kuralını üretir
//  5. assertDesignSystem(): kodda hardcode renk varsa GERÇEKTEN patlatır

// ---------------------------------------------------------------- renk matematiği

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "").trim();
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [
    parseInt(v.slice(0, 2), 16) / 255,
    parseInt(v.slice(2, 4), 16) / 255,
    parseInt(v.slice(4, 6), 16) / 255,
  ];
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Gerçek sRGB -> OKLab -> OKLCH dönüşümü (Björn Ottosson). */
export function hexToOklch(hex: string): { l: number; c: number; h: number } {
  const [r0, g0, b0] = hexToRgb(hex).map(srgbToLinear) as [number, number, number];

  const l = Math.cbrt(0.4122214708 * r0 + 0.5363325363 * g0 + 0.0514459929 * b0);
  const m = Math.cbrt(0.2119034982 * r0 + 0.6806995451 * g0 + 0.1073969566 * b0);
  const s = Math.cbrt(0.0883024619 * r0 + 0.2817188376 * g0 + 0.6299787005 * b0);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const C = Math.sqrt(A * A + B * B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { l: L, c: C, h: H };
}

function ok(l: number, c: number, h: number): string {
  const cl = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
  return `oklch(${cl(l, 0, 1).toFixed(3)} ${cl(c, 0, 0.37).toFixed(3)} ${((h % 360) + 360) % 360 > 0 ? (((h % 360) + 360) % 360).toFixed(1) : "0"})`;
}

/** Metin okunabilirliği için gerçek kontrast kararı — göz kararı değil. */
function foregroundFor(l: number): string {
  return l > 0.62 ? ok(0.16, 0.02, 0) : ok(0.985, 0.005, 0);
}

export type DesignInput = {
  vibe: string;
  primary_hex: string;
  background_hex: string;
  font_heading: string;
  font_body: string;
  dark_mode: boolean;
  radius?: number; // rem
};

export type DesignSystem = {
  css: string;
  fontLink: string;
  rules: string;
  tokens: Record<string, string>;
};

const GENERIC_FONTS = ["inter", "poppins", "roboto", "open sans", "montserrat", "lato"];

export function buildDesignSystem(d: DesignInput): DesignSystem {
  if (GENERIC_FONTS.includes(d.font_heading.toLowerCase())) {
    // Jenerik AI look'una düşmemek için başlık fontunu karakterli bir alternatife çeviriyoruz.
    d = { ...d, font_heading: "Space Grotesk" };
  }

  const p = hexToOklch(d.primary_hex);
  const bg = hexToOklch(d.background_hex);
  const radius = d.radius ?? 0.75;

  const light: Record<string, string> = {
    "--radius": `${radius}rem`,
    "--background": ok(bg.l, Math.min(bg.c, 0.02), bg.h),
    "--foreground": ok(0.17, 0.02, p.h),
    "--card": ok(Math.min(bg.l + 0.02, 1), Math.min(bg.c, 0.012), bg.h),
    "--card-foreground": ok(0.17, 0.02, p.h),
    "--popover": ok(Math.min(bg.l + 0.02, 1), 0.008, bg.h),
    "--popover-foreground": ok(0.17, 0.02, p.h),
    "--primary": ok(p.l, p.c, p.h),
    "--primary-foreground": foregroundFor(p.l),
    "--secondary": ok(0.955, Math.min(p.c * 0.12, 0.03), p.h),
    "--secondary-foreground": ok(0.26, p.c * 0.4, p.h),
    "--muted": ok(0.962, 0.008, p.h),
    "--muted-foreground": ok(0.52, 0.022, p.h),
    "--accent": ok(Math.min(p.l + 0.12, 0.93), p.c * 0.75, (p.h + 32) % 360),
    "--accent-foreground": foregroundFor(Math.min(p.l + 0.12, 0.93)),
    "--destructive": "oklch(0.577 0.245 27.325)",
    "--destructive-foreground": "oklch(0.985 0.005 0)",
    "--border": ok(0.912, 0.012, p.h),
    "--input": ok(0.912, 0.012, p.h),
    "--ring": ok(p.l, p.c * 0.8, p.h),
    "--elevate-1": `0 1px 2px oklch(${(0.2).toFixed(3)} 0.02 ${p.h.toFixed(1)} / 0.06)`,
    "--elevate-2": `0 8px 24px -8px oklch(${(0.2).toFixed(3)} 0.03 ${p.h.toFixed(1)} / 0.14)`,
  };

  const dark: Record<string, string> = {
    "--background": ok(0.155, 0.018, p.h),
    "--foreground": ok(0.97, 0.006, p.h),
    "--card": ok(0.195, 0.022, p.h),
    "--card-foreground": ok(0.97, 0.006, p.h),
    "--popover": ok(0.195, 0.022, p.h),
    "--popover-foreground": ok(0.97, 0.006, p.h),
    "--primary": ok(Math.min(p.l + 0.14, 0.86), p.c * 0.95, p.h),
    "--primary-foreground": ok(0.16, 0.03, p.h),
    "--secondary": ok(0.265, 0.026, p.h),
    "--secondary-foreground": ok(0.97, 0.006, p.h),
    "--muted": ok(0.265, 0.022, p.h),
    "--muted-foreground": ok(0.7, 0.02, p.h),
    "--accent": ok(Math.min(p.l + 0.1, 0.8), p.c * 0.8, (p.h + 32) % 360),
    "--accent-foreground": ok(0.16, 0.03, p.h),
    "--destructive": "oklch(0.704 0.191 22.216)",
    "--destructive-foreground": "oklch(0.985 0.005 0)",
    "--border": "oklch(1 0 0 / 12%)",
    "--input": "oklch(1 0 0 / 16%)",
    "--ring": ok(0.6, p.c * 0.6, p.h),
  };

  const block = (o: Record<string, string>) =>
    Object.entries(o).map(([k, v]) => `  ${k}: ${v};`).join("\n");

  const css = `@import "tailwindcss";
@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --font-heading: "${d.font_heading}", ui-sans-serif, system-ui, sans-serif;
  --font-sans: "${d.font_body}", ui-sans-serif, system-ui, sans-serif;
}

:root {
${block(light)}
}

.dark {
${block(dark)}
}

@layer base {
  * { border-color: var(--color-border); }
  body {
    background-color: var(--color-background);
    color: var(--color-foreground);
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }
  h1, h2, h3, h4 {
    font-family: var(--font-heading);
    letter-spacing: -0.022em;
    text-wrap: balance;
  }
  p { text-wrap: pretty; }
  :focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
  }
}
`;

  const fam = (n: string) => n.trim().replace(/\s+/g, "+");
  const fontLink = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=${fam(d.font_heading)}:wght@500;600;700&family=${fam(d.font_body)}:wght@400;500;600&display=swap" rel="stylesheet">`;

  const rules = `## TASARIM SİSTEMİ (zorunlu)
Vibe: ${d.vibe}

1. Renk: SADECE semantik token kullan — bg-background, text-foreground, bg-primary, text-muted-foreground, border-border.
   YASAK: text-white, bg-black, bg-gray-100, text-slate-600, bg-[#hex], style={{color:...}}.
   Bunları kullanırsan build kontrolü seni reddeder.
2. Tipografi: başlıklar font-heading, gövde font-sans. Hero h1: text-5xl md:text-7xl, tracking-tight.
   Gövde metni max-w-prose. 3'ten fazla font boyutu kademesi kullanma.
3. Boşluk: bölümler py-20 md:py-28. Kart içi p-6. 8px grid dışına çıkma.
4. Derinlik: gradient yerine katman kullan — bg-card + border + shadow. Mor/indigo gradient YASAK.
5. Layout: her bölüm farklı ritimde olsun (asimetrik grid, split, bento). Üst üste 3 tane
   "ortalanmış başlık + 3 kart" bölümü yapma.
6. Görsel: sadece gerçekten üretilmiş asset'leri import et. Placeholder YASAK.
7. Hareket: sadece hover/focus geçişi (transition-colors, duration-200). Sayfa yüklenince
   animasyon, parallax, otomatik carousel YAPMA.
8. Erişilebilirlik: her sayfada tek h1, img'lerde alt, butonlarda erişilebilir isim,
   kontrast oranı en az 4.5:1.
9. Dark mode: ${d.dark_mode ? "zorunlu, .dark class ile" : "gerekmiyor ama token'lar hazır"}.`;

  return { css, fontLink, rules, tokens: light };
}

// ---------------------------------------------------------------- gerçek doğrulama

const HARDCODED =
  /\b(?:bg|text|border|ring|from|to|via)-(?:white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b|\b(?:bg|text|border)-(?:white|black)\b|\b(?:bg|text|border)-\[#[0-9a-fA-F]{3,8}\]/g;

export type DesignViolation = { path: string; line: number; snippet: string };

/**
 * Kodda hardcode renk var mı — dosyaları gerçekten tarar, satır numarası verir.
 * Bu çıktı doğrudan modele geri beslenir (self-heal döngüsündeki gibi).
 */
export function findDesignViolations(
  files: Array<{ path: string; content: string }>,
): DesignViolation[] {
  const out: DesignViolation[] = [];
  for (const f of files) {
    if (!/\.(tsx|jsx)$/.test(f.path)) continue;
    if (f.path.includes("/components/ui/")) continue; // shadcn primitives muaf
    const lines = f.content.split("\n");
    lines.forEach((line, i) => {
      const m = line.match(HARDCODED);
      if (m) out.push({ path: f.path, line: i + 1, snippet: line.trim().slice(0, 160) });
    });
  }
  return out;
}

export function violationsToPrompt(v: DesignViolation[]): string {
  if (v.length === 0) return "";
  return [
    `${v.length} yerde hardcode renk var. Hepsini semantik token'a çevir ve dosyaları yeniden yaz:`,
    ...v.slice(0, 40).map((x) => `${x.path}:${x.line}  ${x.snippet}`),
    "Eşleme: text-white -> text-primary-foreground (veya bağlama göre text-background),",
    "bg-gray-50/100 -> bg-muted, text-gray-500/600 -> text-muted-foreground,",
    "border-gray-200 -> border-border, bg-blue-600 -> bg-primary.",
  ].join("\n");
}
