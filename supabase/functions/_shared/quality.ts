// supabase/functions/_shared/quality.ts
//
// MODERNLİK KAPISI.
// "Güzel yap" demek işe yaramıyor. Bunun yerine ölçülebilir kurallar koyup
// diskteki gerçek koda bakıyoruz. Skor eşiği geçilmezse build BAŞARILI SAYILMAZ,
// ihlaller self-heal döngüsüne gerçek hata gibi geri beslenir.

export type QFile = { path: string; content: string };
export type QIssue = { severity: "block" | "warn"; path: string; rule: string; fix: string };

const PAGE_RE = /^src\/pages\/.+\.tsx$/;

function pages(files: QFile[]): QFile[] {
  return files.filter((f) => PAGE_RE.test(f.path) && !/NotFound\.tsx$/.test(f.path));
}
function all(files: QFile[]): QFile[] {
  return files.filter((f) => /^src\/.+\.(tsx|jsx)$/.test(f.path));
}

const BANNED_TEXT = [
  /lorem ipsum/i,
  /buraya\s+(metin|yazı|içerik)/i,
  /placeholder text/i,
  /\bTODO\b/,
  /örnek metin/i,
  /Coming soon/i,
];

const BANNED_FONTS = /(Inter|Poppins|Roboto|Open Sans)/i;

/** Hardcoded renk: bg-white, text-black, bg-[#fff], style={{color:'#fff'}} */
const HARDCODED_COLOR =
  /(class(Name)?=["'`][^"'`]*\b(bg|text|border|from|to|via)-(white|black|gray-\d{2,3}|slate-\d{2,3}|zinc-\d{2,3}|red-\d{2,3}|blue-\d{2,3}|purple-\d{2,3}|indigo-\d{2,3})\b)|(\b(bg|text|border)-\[#[0-9a-fA-F]{3,8}\])|(#[0-9a-fA-F]{6}["'])/;

export function auditQuality(files: QFile[], opts: {
  /** Üretilmiş görsellerin proje içi yolları: src/assets/hero.webp */
  imagePaths: string[];
  minPages: number;
}): { issues: QIssue[]; score: number } {
  const issues: QIssue[] = [];
  const ps = pages(files);
  const src = all(files);
  const joined = src.map((f) => f.content).join("\n");

  // 1) çoklu sayfa
  if (ps.length < opts.minPages) {
    issues.push({
      severity: "block",
      path: "src/pages",
      rule: `en az ${opts.minPages} gerçek sayfa gerekli, ${ps.length} var`,
      fix: "Eksik sayfa dosyalarını doldur; tek sayfaya toplama.",
    });
  }

  // 2) hero'da GERÇEK üretilmiş görsel arka plan
  const home = ps.find((f) => /Home\.tsx$/.test(f.path));
  if (home) {
    const usesGenerated = opts.imagePaths.some((p) => {
      const base = p.split("/").pop()!;
      return home.content.includes(base);
    });
    if (opts.imagePaths.length > 0 && !usesGenerated) {
      issues.push({
        severity: "block",
        path: home.path,
        rule: "hero bölümünde üretilen görsel kullanılmamış",
        fix: `Üretilen görseli import et ve hero arka planı yap: import hero from "@/assets/${opts.imagePaths[0].split("/").pop()}"; sonra <section style={{ backgroundImage: \`url(\${hero})\` }} className="bg-cover bg-center"> + üstüne okunabilirlik için gradient overlay.`,
      });
    }
    if (!/backgroundImage|bg-\[url\(/.test(home.content) && opts.imagePaths.length > 0) {
      issues.push({
        severity: "block",
        path: home.path,
        rule: "hero'da arka plan görseli yok",
        fix: "Hero'ya tam genişlik arka plan görseli + koyu gradient overlay + büyük başlık ekle.",
      });
    }
  }

  // 3) her sayfada dış CDN/placeholder görsel yasak (her şey proje içinde)
  for (const f of src) {
    const m = f.content.match(/https?:\/\/[^"'`\s)]+\.(png|jpe?g|webp|svg|avif)/i);
    if (m) {
      issues.push({
        severity: "block",
        path: f.path,
        rule: `dış görsel bağlantısı: ${m[0].slice(0, 80)}`,
        fix: "Görselleri projenin kendi src/assets klasöründen import et. unsplash/placehold/via.placeholder yasak.",
      });
    }
  }

  // 4) placeholder metin
  for (const f of src) {
    for (const re of BANNED_TEXT) {
      if (re.test(f.content)) {
        issues.push({
          severity: "block",
          path: f.path,
          rule: `dolgu metin bulundu (${re.source})`,
          fix: "Sektöre uygun gerçek Türkçe içerik yaz.",
        });
        break;
      }
    }
  }

  // 5) hardcoded renk (tasarım token'ı kullanılmalı)
  for (const f of src) {
    if (HARDCODED_COLOR.test(f.content)) {
      issues.push({
        severity: "block",
        path: f.path,
        rule: "sabit renk sınıfı/hex kullanılmış",
        fix: "bg-background, text-foreground, bg-primary, text-muted-foreground gibi semantik token kullan.",
      });
    }
  }

  // 6) jenerik font
  if (BANNED_FONTS.test(joined)) {
    issues.push({
      severity: "warn",
      path: "src",
      rule: "jenerik font (Inter/Poppins/Roboto)",
      fix: "Tasarım sisteminde seçilen karakterli font çiftini kullan.",
    });
  }

  // 7) responsive
  for (const f of ps) {
    if (!/\b(sm|md|lg):/.test(f.content)) {
      issues.push({
        severity: "block",
        path: f.path,
        rule: "responsive sınıf yok",
        fix: "md: / lg: kırılımlarıyla mobil-önce düzen kur.",
      });
    }
  }

  // 8) modern detaylar: en az biri (gradient, blur, shadow, rounded-2xl, animate/transition)
  for (const f of ps) {
    const modern =
      /(bg-gradient|backdrop-blur|shadow-(lg|xl|2xl)|rounded-(2xl|3xl)|transition|animate-)/.test(f.content);
    if (!modern) {
      issues.push({
        severity: "warn",
        path: f.path,
        rule: "modern görsel detay yok",
        fix: "Yumuşak gölge, gradient, hover geçişi, geniş radius, kademeli giriş animasyonu ekle.",
      });
    }
  }

  // 9) içerik hacmi: her sayfa en az 3 <section>
  for (const f of ps) {
    const sections = (f.content.match(/<section\b/g) ?? []).length;
    if (sections < 3) {
      issues.push({
        severity: "block",
        path: f.path,
        rule: `sadece ${sections} <section> var`,
        fix: "Sayfayı en az 3-5 anlamlı bölüme ayır (hero, içerik, sosyal kanıt, CTA).",
      });
    }
  }

  // 10) erişilebilirlik: img alt
  for (const f of src) {
    const imgs = f.content.match(/<img\b[^>]*>/g) ?? [];
    if (imgs.some((t) => !/\balt=/.test(t))) {
      issues.push({ severity: "block", path: f.path, rule: "alt'sız <img>", fix: "Her görsele açıklayıcı alt yaz." });
    }
  }

  // 11) tek H1
  for (const f of ps) {
    const h1 = (f.content.match(/<h1\b/g) ?? []).length;
    if (h1 !== 1) {
      issues.push({ severity: "warn", path: f.path, rule: `${h1} adet <h1>`, fix: "Sayfa başına tam 1 <h1> bırak." });
    }
  }

  const blocks = issues.filter((i) => i.severity === "block").length;
  const warns = issues.length - blocks;
  const score = Math.max(0, 100 - blocks * 12 - warns * 4);
  return { issues, score };
}

export function qualityToPrompt(issues: QIssue[]): string {
  if (issues.length === 0) return "";
  const lines = issues
    .map((i) => `- [${i.severity.toUpperCase()}] ${i.path}: ${i.rule}\n  ÇÖZÜM: ${i.fix}`)
    .join("\n");
  return `## KALİTE İHLALLERİ (gerçek dosya taramasından)
Bunlar build hatası kadar ciddidir. Hepsini düzelt, sonra tekrar build al.

${lines}`;
}

/** Kapı: block varsa veya skor eşiğin altındaysa geçmez. */
export function qualityGate(
  files: QFile[],
  opts: { imagePaths: string[]; minPages: number; minScore?: number },
): { pass: boolean; score: number; feedback: string; issues: QIssue[] } {
  const { issues, score } = auditQuality(files, opts);
  const hasBlock = issues.some((i) => i.severity === "block");
  const pass = !hasBlock && score >= (opts.minScore ?? 80);
  return { pass, score, feedback: qualityToPrompt(issues), issues };
}
