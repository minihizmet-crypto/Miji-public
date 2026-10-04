// supabase/functions/_shared/pages.ts
//
// ÇOKLU SAYFA MOTORU.
// Sorun: model "tek sayfa + #hakkimizda anchor" üretiyor.
// Çözüm: sayfa listesini MODELE BIRAKMA. Önce burada planla, router dosyasını
// ve boş sayfa iskeletlerini SEN yaz, sonra modelden sadece içerik doldurmasını
// iste, sonra dosya sistemine bakarak DOĞRULA.
//
// Hiçbir fonksiyon "oldu" demez; hepsi diskteki gerçek dosyaya bakar.

import type { ProjectSpec } from "./intake.ts";

export type PagePlan = {
  /** URL yolu: "/", "/hakkimizda" */
  path: string;
  /** Dosya: src/pages/Hakkimizda.tsx */
  file: string;
  /** React bileşen adı */
  component: string;
  /** Menüde görünecek ad */
  navLabel: string;
  /** Menüde görünsün mü (ör. /gizlilik footer'da kalsın) */
  inNav: boolean;
  /** Bu sayfada OLMASI ZORUNLU bölümler */
  sections: string[];
  title: string;
  description: string;
};

const TR_MAP: Record<string, string> = {
  ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u",
  Ç: "C", Ğ: "G", İ: "I", Ö: "O", Ş: "S", Ü: "U",
};

export function slugify(s: string): string {
  return s
    .split("").map((ch) => TR_MAP[ch] ?? ch).join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function pascal(s: string): string {
  return slugify(s).split("-").filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1)).join("") || "Page";
}

/** Site tipine göre minimum sayfa seti. Tek sayfa ASLA yeterli değil. */
const BLUEPRINTS: Record<string, Array<{ label: string; sections: string[]; inNav?: boolean }>> = {
  business: [
    { label: "Ana Sayfa", sections: ["hero", "hizmet-ozet", "neden-biz", "referans", "cta"] },
    { label: "Hizmetler", sections: ["hero-kucuk", "hizmet-listesi", "surec", "cta"] },
    { label: "Hakkimizda", sections: ["hero-kucuk", "hikaye", "ekip", "degerler"] },
    { label: "Iletisim", sections: ["hero-kucuk", "iletisim-formu", "harita-bilgi", "sss"] },
  ],
  saas: [
    { label: "Ana Sayfa", sections: ["hero", "ozellikler", "sosyal-kanit", "cta"] },
    { label: "Ozellikler", sections: ["hero-kucuk", "ozellik-grid", "karsilastirma"] },
    { label: "Fiyatlandirma", sections: ["hero-kucuk", "plan-kartlari", "sss"] },
    { label: "Blog", sections: ["hero-kucuk", "yazi-listesi"] },
    { label: "Iletisim", sections: ["iletisim-formu"] },
  ],
  ecommerce: [
    { label: "Ana Sayfa", sections: ["hero", "one-cikan-urunler", "kategoriler", "cta"] },
    { label: "Urunler", sections: ["filtre", "urun-grid"] },
    { label: "Sepet", sections: ["sepet-listesi", "ozet"] },
    { label: "Hakkimizda", sections: ["hikaye", "degerler"] },
    { label: "Iletisim", sections: ["iletisim-formu"] },
  ],
  portfolio: [
    { label: "Ana Sayfa", sections: ["hero", "secili-isler", "hakkinda-ozet", "cta"] },
    { label: "Projeler", sections: ["proje-grid"] },
    { label: "Hakkimda", sections: ["biyografi", "yetenekler", "deneyim"] },
    { label: "Iletisim", sections: ["iletisim-formu"] },
  ],
  blog: [
    { label: "Ana Sayfa", sections: ["hero", "one-cikan-yazi", "son-yazilar"] },
    { label: "Yazilar", sections: ["yazi-listesi", "kategori-filtre"] },
    { label: "Hakkinda", sections: ["biyografi"] },
    { label: "Iletisim", sections: ["iletisim-formu"] },
  ],
};

/**
 * Spec'ten gerçek sayfa planı. spec.pages varsa onu kullanır, yoksa
 * site tipine göre blueprint uygular. Sonuç HER ZAMAN >= 3 sayfa.
 */
export function planPages(spec: ProjectSpec): PagePlan[] {
  const kind = (spec as unknown as { site_type?: string }).site_type ?? "business";
  const declared = (spec as unknown as { pages?: Array<{ name: string; sections?: string[] }> }).pages;

  const base =
    declared && declared.length >= 3
      ? declared.map((p) => ({ label: p.name, sections: p.sections ?? [] }))
      : (BLUEPRINTS[kind] ?? BLUEPRINTS["business"]);

  const plans: PagePlan[] = base.map((b, idx) => {
    const slug = idx === 0 ? "" : slugify(b.label);
    const comp = idx === 0 ? "Home" : pascal(b.label);
    return {
      path: idx === 0 ? "/" : `/${slug}`,
      file: `src/pages/${comp}.tsx`,
      component: comp,
      navLabel: b.label,
      inNav: (b as { inNav?: boolean }).inNav !== false,
      sections: b.sections.length ? b.sections : ["hero", "icerik", "cta"],
      title: idx === 0 ? `${spec.name} — ${spec.tagline ?? b.label}` : `${b.label} | ${spec.name}`,
      description:
        idx === 0
          ? (spec.description ?? `${spec.name} resmi web sitesi.`).slice(0, 155)
          : `${spec.name} ${b.label.toLowerCase()} sayfası.`.slice(0, 155),
    };
  });

  // 404 her zaman var.
  plans.push({
    path: "*",
    file: "src/pages/NotFound.tsx",
    component: "NotFound",
    navLabel: "404",
    inNav: false,
    sections: ["404-mesaj", "ana-sayfaya-don"],
    title: `Sayfa bulunamadı | ${spec.name}`,
    description: "Aradığınız sayfa taşınmış veya silinmiş olabilir.",
  });

  return plans;
}

// --------------------------------------------------------------- iskele yazımı

/** react-router-dom v6 için gerçek router dosyası. Modele bırakılmaz. */
export function renderAppRouter(plans: PagePlan[]): string {
  const real = plans.filter((p) => p.path !== "*");
  const nf = plans.find((p) => p.path === "*");
  const imports = plans
    .map((p) => `import ${p.component} from "./pages/${p.component}";`)
    .join("\n");
  const routes = real
    .map((p) => `        <Route path="${p.path}" element={<${p.component} />} />`)
    .join("\n");

  return `import { BrowserRouter, Routes, Route } from "react-router-dom";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import ScrollToTop from "./components/ScrollToTop";
${imports}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <SiteHeader />
      <main className="min-h-[60vh]">
        <Routes>
${routes}
${nf ? `          <Route path="*" element={<${nf.component} />} />` : ""}
        </Routes>
      </main>
      <SiteFooter />
    </BrowserRouter>
  );
}
`;
}

export function renderScrollToTop(): string {
  return `import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export default function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }); }, [pathname]);
  return null;
}
`;
}

export function renderHeader(spec: ProjectSpec, plans: PagePlan[]): string {
  const links = plans
    .filter((p) => p.inNav && p.path !== "*")
    .map((p) => `  { to: "${p.path}", label: "${p.navLabel}" },`)
    .join("\n");

  return `import { useState } from "react";
import { NavLink, Link } from "react-router-dom";
import { Menu, X } from "lucide-react";

const links = [
${links}
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="text-lg font-semibold tracking-tight text-foreground">
          ${spec.name}
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                \`rounded-md px-3 py-2 text-sm transition-colors \${
                  isActive ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground"
                }\`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <button
          aria-label="Menü"
          className="md:hidden text-foreground"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-border/60 bg-background px-4 pb-4 md:hidden">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              onClick={() => setOpen(false)}
              className="block py-3 text-sm text-foreground"
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}
`;
}

export function renderFooter(spec: ProjectSpec, plans: PagePlan[]): string {
  const links = plans
    .filter((p) => p.path !== "*")
    .map((p) => `        <Link to="${p.path}" className="text-muted-foreground hover:text-foreground">${p.navLabel}</Link>`)
    .join("\n");

  return `import { Link } from "react-router-dom";

export default function SiteFooter() {
  return (
    <footer className="border-t border-border/60 bg-card">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:grid-cols-2">
        <div>
          <p className="text-base font-semibold text-foreground">${spec.name}</p>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            ${(spec.tagline ?? spec.description ?? "").replace(/"/g, "'").slice(0, 140)}
          </p>
        </div>
        <nav className="flex flex-col gap-2 text-sm sm:items-end">
${links}
        </nav>
      </div>
      <div className="border-t border-border/60 py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} ${spec.name}
      </div>
    </footer>
  );
}
`;
}

/** Sayfa iskeleti: model bunu SİLMEZ, sadece bölümleri doldurur. */
export function renderPageStub(p: PagePlan): string {
  const marks = p.sections
    .map((s) => `      {/* SECTION:${s} — bu bölümü gerçek içerikle doldur, yorumu koru */}`)
    .join("\n");

  return `import PageMeta from "../components/PageMeta";

export default function ${p.component}() {
  return (
    <>
      <PageMeta title="${p.title.replace(/"/g, "'")}" description="${p.description.replace(/"/g, "'")}" />
${marks}
    </>
  );
}
`;
}

export function renderPageMeta(): string {
  return `import { useEffect } from "react";

function setMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(\`meta[\${attr}="\${key}"]\`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

export default function PageMeta({
  title,
  description,
  image,
}: { title: string; description: string; image?: string }) {
  useEffect(() => {
    document.title = title;
    setMeta("name", "description", description);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:type", "website");
    setMeta("name", "twitter:card", "summary_large_image");
    if (image) {
      setMeta("property", "og:image", image);
      setMeta("name", "twitter:image", image);
    }
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = window.location.origin + window.location.pathname;
  }, [title, description, image]);
  return null;
}
`;
}

export type ScaffoldWriter = (path: string, content: string) => Promise<void>;

/** İskeleyi GERÇEKTEN diske yazar. Var olan sayfa dosyasının üstüne yazmaz. */
export async function scaffoldPages(opts: {
  spec: ProjectSpec;
  plans: PagePlan[];
  writeFile: ScaffoldWriter;
  exists: (path: string) => Promise<boolean>;
}): Promise<{ written: string[] }> {
  const written: string[] = [];
  const put = async (path: string, content: string, overwrite: boolean) => {
    if (!overwrite && (await opts.exists(path))) return;
    await opts.writeFile(path, content);
    written.push(path);
  };

  // Chrome her zaman yeniden yazılır (plan değişmiş olabilir).
  await put("src/App.tsx", renderAppRouter(opts.plans), true);
  await put("src/components/SiteHeader.tsx", renderHeader(opts.spec, opts.plans), true);
  await put("src/components/SiteFooter.tsx", renderFooter(opts.spec, opts.plans), true);
  await put("src/components/ScrollToTop.tsx", renderScrollToTop(), true);
  await put("src/components/PageMeta.tsx", renderPageMeta(), true);

  // Sayfa içerikleri korunur.
  for (const p of opts.plans) {
    await put(p.file, renderPageStub(p), false);
  }
  return { written };
}

// ----------------------------------------------------------------- doğrulama

export type PageIssue = { path: string; problem: string };

/**
 * Diskteki gerçek dosyalara bakar. "Model dedi ki" yok.
 *  - her planlanan sayfa dosyası var mı
 *  - App.tsx'te Route kaydı var mı
 *  - sayfa hâlâ boş iskelet mi (SECTION yorumu var ama JSX yok)
 *  - anchor-only navigasyon (#hakkimizda) kullanılmış mı
 */
export function verifyPages(
  plans: PagePlan[],
  files: Array<{ path: string; content: string }>,
): { ok: boolean; issues: PageIssue[] } {
  const byPath = new Map(files.map((f) => [f.path, f.content]));
  const issues: PageIssue[] = [];
  const app = byPath.get("src/App.tsx") ?? "";

  for (const p of plans) {
    const src = byPath.get(p.file);
    if (src === undefined) {
      issues.push({ path: p.file, problem: "sayfa dosyası yok" });
      continue;
    }
    if (p.path !== "*" && !app.includes(`path="${p.path}"`)) {
      issues.push({ path: "src/App.tsx", problem: `${p.path} için <Route> kaydı yok` });
    }
    const body = src.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    if (body.replace(/\s/g, "").length < 320) {
      issues.push({ path: p.file, problem: "sayfa hâlâ boş iskelet, gerçek içerik yok" });
    }
    for (const s of p.sections) {
      // Bölüm ya doldurulmuş (yorum + altında JSX) ya da hiç yok.
      if (!src.includes(`SECTION:${s}`) && !new RegExp(`data-section=["']${s}["']`).test(src)) {
        issues.push({ path: p.file, problem: `"${s}" bölümü kayıp` });
      }
    }
    if (/<a\s+href=["']#/.test(src) && plans.length > 2) {
      issues.push({
        path: p.file,
        problem: "sayfalar arası geçiş için #anchor kullanılmış; <Link to=\"/...\"> kullan",
      });
    }
    if (/<a\s+href=["']\/(?!\/)/.test(src)) {
      issues.push({ path: p.file, problem: "iç bağlantıda <a href>; react-router <Link> kullan" });
    }
  }

  return { ok: issues.length === 0, issues };
}

export function pagesInstruction(plans: PagePlan[]): string {
  const list = plans
    .map((p) => `- ${p.path} -> ${p.file} (${p.component}) bölümler: ${p.sections.join(", ")}`)
    .join("\n");
  return `## SAYFA YAPISI (ZORUNLU)
Router, header, footer ve sayfa iskeletleri ZATEN diske yazıldı. Yeni sayfa dosyası uydurma,
App.tsx'i yeniden yazma, tek sayfaya toplama.

${list}

Kurallar:
- Her sayfa dosyasındaki {/* SECTION:xxx */} yorumlarını KORU ve hemen altına o bölümün
  gerçek JSX'ini yaz. Her bölüm en az bir başlık + gerçek metin + görsel/ikon içermeli.
- Lorem ipsum, "buraya metin gelecek", TODO YASAK. Sektöre uygun gerçek Türkçe metin yaz.
- Sayfalar arası geçiş SADECE react-router <Link to="/..."> ile. #anchor veya <a href="/..."> yasak.
- PageMeta bileşenini her sayfanın en üstünde bırak; başlık/açıklamayı sayfaya özel tut.`;
}
