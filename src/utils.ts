import { AI_BRIDGE_SCRIPT } from "./constants";
import { ProjectFile } from "./types";
import { lintAndFixProject } from "./lib/codeLinter";

export async function hashStr(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

import { getCredits, spendCredit, isUnlimited } from "./lib/credits";

export function getDailyUsage(): { count: number; resetTime: number } {
  const c = getCredits();
  return { count: c.max - c.count, resetTime: Date.now() + c.nextRefillIn };
}

export function spendDailyCredit(): number {
  spendCredit();
  return getDailyRemaining();
}

export function getDailyRemaining(): number {
  if (isUnlimited()) return 999;
  return getCredits().count;
}

export function getUsedCoupons(): string[] {
  try { return JSON.parse(localStorage.getItem("mini_ai_used_coupons") || "[]"); } catch { return []; }
}

export function markCouponUsed(code: string) {
  const used = getUsedCoupons();
  used.push(code.toUpperCase());
  localStorage.setItem("mini_ai_used_coupons", JSON.stringify(used));
}

export function isCouponUsed(code: string): boolean {
  return getUsedCoupons().includes(code.toUpperCase());
}

export function getAdminCoupons(): { code: string; plan: "pro" | "max" }[] {
  try { return JSON.parse(localStorage.getItem("mini_ai_admin_coupons") || "[]"); } catch { return []; }
}

export function saveAdminCoupons(list: { code: string; plan: "pro" | "max" }[]) {
  localStorage.setItem("mini_ai_admin_coupons", JSON.stringify(list));
}

export function injectAIBridge(html: string): string {
  if (!html) return html;
  if (html.includes('Mini AI Bridge')) return html;
  if (html.includes('</head>')) return html.replace('</head>', AI_BRIDGE_SCRIPT + '</head>');
  if (html.includes('<body')) return html.replace('<body', AI_BRIDGE_SCRIPT + '<body');
  return AI_BRIDGE_SCRIPT + html;
}

export function safeUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try { return crypto.randomUUID(); } catch {}
  }
  return "id_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 9);
}

export function generateProjectApiKey(): string {
  const uid = localStorage.getItem("mini_ai_uid") || (() => {
    const id = "usr_" + safeUUID().replace(/[^a-zA-Z0-9]/g, "").slice(0, 12);
    localStorage.setItem("mini_ai_uid", id);
    return id;
  })();
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `mak_${uid}_${ts}_${rand}`;
}

export function getLangFromPath(p: string): string {
  const ext = p.split(".").pop()?.toLowerCase() || "";
  const map: Record<string, string> = {
    tsx: "tsx", ts: "typescript", jsx: "jsx", js: "javascript",
    html: "html", css: "css", json: "json", env: "bash",
    md: "markdown", py: "python", sh: "bash", yaml: "yaml", yml: "yaml",
    sql: "sql", svg: "xml", xml: "xml",
  };
  return map[ext] || "text";
}

export function parseMultiFileResponse(raw: string): { chat?: string; plan?: string; files: ProjectFile[]; mainHtml?: string } {
  const files: ProjectFile[] = [];
  let chat = "";
  let plan = "";
  
  const chatMatch = raw.match(/\[CHAT\]\s*([\s\S]*?)(?=\[FILE:|\[PLAN\]|\[CODE:|```(?:file:|[\w]+\.[\w]+)|$)/i);
  if (chatMatch) chat = chatMatch[1].trim();
  else {
    const preFileMatch = raw.match(/^([\s\S]*?)(?=\[FILE:|\[PLAN\]|\[CODE:|```(?:file:|[\w]+\.[\w]+))/i);
    if (preFileMatch && preFileMatch[1].trim()) chat = preFileMatch[1].trim();
  }
  
  const planMatch = raw.match(/\[PLAN\]\s*([\s\S]*?)(?=\[FILE:|\[CODE:|$)/i);
  if (planMatch) plan = planMatch[1].trim();

  // 1. [FILE:dosya_adi.ext] ... [/FILE] or [FILE:dosya_adi.ext]
  const fileRegex = /\[FILE:([^\]\n\r]+)\]\s*([\s\S]*?)(?=\[\/FILE\]|\[FILE:|$)/gi;
  let match;
  while ((match = fileRegex.exec(raw)) !== null) {
    let content = match[2].trim();
    content = content.replace(/\[\/FILE\]/gi, "").trim();
    content = content.replace(/^```[\w]*\s*\n?/i, "").replace(/\n?```\s*$/i, "").trim();
    const path = match[1].trim();
    if (path && content && !files.some(f => f.path === path)) {
      files.push({ path, content, lang: getLangFromPath(path) });
    }
  }

  // 2. ```file:dosya_adi.ext or ```txt:dosya_adi.txt or ```dosya_adi.txt
  const fencedFileRegex = /```(?:file:|[\w]+:)?([a-zA-Z0-9_\-./]+\.[a-zA-Z0-9]+)\s*\n([\s\S]*?)```/gi;
  while ((match = fencedFileRegex.exec(raw)) !== null) {
    const path = match[1].trim();
    const content = match[2].trim();
    if (path && content && !files.some(f => f.path === path)) {
      files.push({ path, content, lang: getLangFromPath(path) });
    }
  }

  // 3. ### Dosya: dosya_adi.ext or **Dosya: dosya_adi.ext** followed by ```...```
  const headerFileRegex = /(?:###|\*\*|#)\s*(?:Dosya|File)?\s*:?\s*([a-zA-Z0-9_\-./]+\.[a-zA-Z0-9]+)\s*(?:\*\*)?\s*\n+```[\w]*\s*\n([\s\S]*?)```/gi;
  while ((match = headerFileRegex.exec(raw)) !== null) {
    const path = match[1].trim();
    const content = match[2].trim();
    if (path && content && !files.some(f => f.path === path)) {
      files.push({ path, content, lang: getLangFromPath(path) });
    }
  }

  const htmlFile = files.find(f => f.path.endsWith(".html")) || files.find(f => f.content.includes("<!DOCTYPE") || f.content.includes("<html"));
  
  return { chat: chat || undefined, plan: plan || undefined, files, mainHtml: htmlFile?.content };
}

export interface FullStackProjectResult {
  chat?: string;
  plan?: string;
  code?: string;
  codeType?: "html" | "react";
  projectFiles?: ProjectFile[];
  projectName?: string;
  architecturePlan?: string;
  databaseQueries?: string[];
}

export function parseAIResponse(raw: string, attachedFileName?: string): FullStackProjectResult {
  let text = raw.trim();

  // 0. `°...°` sarmalayıcı: site kodu bu işaretlerle çevrelenmişse doğrudan çıkar;
  //    açıklama metni kodun dışında kalır (kod sohbete dökülmez).
  {
    const d0 = text.indexOf("°");
    if (d0 !== -1) {
      const d1 = text.indexOf("°", d0 + 1);
      if (d1 !== -1) {
        const siteCode = text.slice(d0 + 1, d1).trim();
        if (siteCode.length > 50 && /<html|<!DOCTYPE|<body|<div|<h1/i.test(siteCode)) {
          const shortChat = text.slice(0, d0).replace(/<[^>]+>/g, "").trim();
          return {
            chat: shortChat || "🚀 Web siteniz oluşturuldu. Önizlemeyi aşağıdan inceleyebilirsiniz.",
            code: siteCode,
            codeType: "html",
          };
        }
      }
    }
  }

  // 1. JSON Şablon Ayrıştırması (Full-Stack SaaS JSON formatı)
  try {
    let jsonStr = text;
    // Eğer markdown codeblock içine alınmışsa temizle
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (jsonMatch) jsonStr = jsonMatch[1].trim();
    else {
      const braceMatch = text.match(/\{[\s\S]*"files"[\s\S]*\}/i);
      if (braceMatch) jsonStr = braceMatch[0].trim();
    }

    if (jsonStr.startsWith("{") && jsonStr.endsWith("}")) {
      const parsed = JSON.parse(jsonStr);
      if (parsed && (Array.isArray(parsed.files) || parsed.project_name || parsed.architecture_plan)) {
        const files: ProjectFile[] = [];
        if (Array.isArray(parsed.files)) {
          for (const f of parsed.files) {
            if (f.path && f.content) {
              files.push({
                path: f.path.trim(),
                content: f.content.trim(),
                lang: getLangFromPath(f.path.trim())
              });
            }
          }
        }

        const sqlQueries: string[] = Array.isArray(parsed.database?.sql_queries) 
          ? parsed.database.sql_queries.map((q: any) => String(q).trim()) 
          : [];

        if (sqlQueries.length > 0 && !files.some(f => f.path.includes("schema.sql"))) {
          files.push({
            path: "supabase/schema.sql",
            content: `-- Supabase PostgreSQL Şeması\n-- Oluşturulma: ${new Date().toLocaleDateString("tr-TR")}\n\n` + sqlQueries.join("\n\n"),
            lang: "sql"
          });
        }

        // Otomatik JSX ve Hook Linter & Fixer
        const { files: lintedFiles } = lintAndFixProject(files);

        // Ana HTML dosyasını bul veya React dosyasından virtual preview üret
        const htmlFile = lintedFiles.find(f => f.path.endsWith(".html") || f.content.includes("<!DOCTYPE"));
        const mainReact = lintedFiles.find(f => f.path.includes("App.jsx") || f.path.includes("App.tsx") || f.path.includes("Dashboard"));

        return {
          chat: parsed.architecture_plan ? `🚀 **${parsed.project_name || "Full-Stack SaaS"}** projesi ${lintedFiles.length} dosya ve veritabanı şemasıyla başarıyla oluşturuldu.` : undefined,
          plan: parsed.architecture_plan,
          projectName: parsed.project_name || "saas-app",
          architecturePlan: parsed.architecture_plan,
          databaseQueries: sqlQueries,
          projectFiles: lintedFiles,
          code: htmlFile?.content || (mainReact ? mainReact.content : (lintedFiles[0]?.content || undefined)),
          codeType: htmlFile ? "html" : "react"
        };
      }
    }
  } catch (_) {
    // JSON parse başarısız olursa diğer yöntemlere geç
  }

  // 2. Çoklu Dosya [FILE:...] Etiketleri Ayrıştırması
  const multi = parseMultiFileResponse(text);
  if (multi.files.length > 0) {
    const hasHtml = !!multi.mainHtml;
    const mainReact = multi.files.find(f => f.path.includes("App.") || f.path.includes("index.") || f.path.endsWith(".jsx") || f.path.endsWith(".tsx"));
    return {
      chat: multi.chat,
      plan: multi.plan,
      code: multi.mainHtml || (mainReact ? mainReact.content : multi.files[0].content),
      codeType: hasHtml ? (multi.mainHtml ? "html" : "react") : (mainReact ? "react" : "html"),
      projectFiles: multi.files,
    };
  }

  // 3. Tekil Kod Bloğu Fallback (Örn: .py, .txt, .sql vb.)
  const codeBlockMatch = text.match(/```([\w]*)\s*\n([\s\S]*?)```/);
  if (codeBlockMatch && !text.includes("<!DOCTYPE") && !text.includes("<html")) {
    const blockLang = codeBlockMatch[1].trim().toLowerCase();
    const blockContent = codeBlockMatch[2].trim();
    if (attachedFileName || blockLang === "txt" || blockLang === "python" || blockLang === "py" || blockLang === "json" || blockLang === "csv" || blockLang === "sql") {
      const fileName = attachedFileName || (blockLang === "python" || blockLang === "py" ? "script.py" : blockLang === "json" ? "data.json" : blockLang === "csv" ? "table.csv" : "dosya.txt");
      const cleanChat = text.replace(/```[\w]*\s*\n[\s\S]*?```/g, "").replace(/\[CHAT\]/gi, "").trim();
      return {
        chat: cleanChat || "Dosyanız başarıyla oluşturuldu/düzenlendi.",
        projectFiles: [{ path: fileName, content: blockContent, lang: getLangFromPath(fileName) }]
      };
    }
  }
  
  if (text.includes("[CHAT]")) {
    text = text.replace(/^```[\w]*\s*\n?/i, "").replace(/\n?```\s*$/i, "").replace(/\[CHAT\]/gi, "").trim();
    if (!text.includes("[CODE:")) return { chat: text };
  }
  const planMatch2 = text.match(/\[PLAN\]\s*([\s\S]*?)(?=\[CODE:|$)/i);
  const codeMatch = text.match(/\[CODE:(html|react)\]\s*([\s\S]*?)$/i);
  if (codeMatch) {
    let code = codeMatch[2].trim();
    code = code.replace(/^```(?:html|tsx|jsx|typescript|javascript)?\s*\n?/i, "").replace(/\n?```\s*$/i, "");
    return { plan: planMatch2?.[1].trim(), code, codeType: codeMatch[1].toLowerCase() as "html" | "react" };
  }
  
  const htmlBlockMatch = text.match(/```(?:html)?\s*(<!DOCTYPE[\s\S]*?(?:<\/html>|$)|<html[\s\S]*?(?:<\/html>|$))/i);
  const directHtmlMatch = text.match(/(<!DOCTYPE[\s\S]*?(?:<\/html>|$)|<html[\s\S]*?(?:<\/html>|$))/i);
  // Doctype olmasa bile bir ```html / ``` fence'i site kodu say (kod chat metni olarak kalmasin)
  const htmlFenceMatch = text.match(/```(?:html|htm)?\s*\n?([\s\S]*?)\s*```/i);
  let matchedHtml: string | null = null;
  if (htmlFenceMatch) {
    const fc = htmlFenceMatch[1].trim();
    const lang = (text.match(/```(html|htm)\b/i) ? "html" : null) || null;
    const looksHtml = /<!DOCTYPE|<html|<div|<section|<h1|<body|<header/i.test(fc);
    if (fc.length > 50 && (lang === "html" || looksHtml)) matchedHtml = fc;
  }
  if (!matchedHtml) {
    matchedHtml = htmlBlockMatch ? htmlBlockMatch[1].trim() : (directHtmlMatch ? directHtmlMatch[1].trim() : null);
  }

  if (matchedHtml && matchedHtml.length > 50) {
    let rawHtml = matchedHtml;
    rawHtml = rawHtml.replace(/```\s*$/g, "").trim();
    if (!rawHtml.includes("</html>")) {
      rawHtml += "\n</html>";
    }

    const titleMatch = rawHtml.match(/<title>([^<]+)<\/title>/i) || rawHtml.match(/<h1[^>]*>([^<]+)<\/h1>/i);
    const projTitle = titleMatch ? titleMatch[1].trim() : "Mini AI Web Projesi";
    const projSlug = projTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    const jsMatch = rawHtml.match(/<script[\s\S]*?>([\s\S]*?)<\/script>/i);
    const cssMatch = rawHtml.match(/<style[\s\S]*?>([\s\S]*?)<\/style>/i);
    const appJsContent = jsMatch ? jsMatch[1].trim() : `// ${projTitle} - Main Application Logic\nconsole.log('${projTitle} initialized');`;
    const cssContent = cssMatch ? cssMatch[1].trim() : `/* ${projTitle} - Global Styles */\n@tailwind base;\n@tailwind components;\n@tailwind utilities;`;

    const convertedFiles: ProjectFile[] = [
      {
        path: "index.html",
        content: rawHtml,
        lang: "html"
      },
      {
        path: "src/App.tsx",
        content: `// ════════════════════════════════════════════════════════════════════════════\n// ${projTitle} — Ana Uygulama Modülü\n// ════════════════════════════════════════════════════════════════════════════\nimport React from 'react';\n\nexport default function App() {\n  return (\n    <div className="min-h-screen bg-stone-950 text-stone-100 p-6">\n      <h1 className="text-2xl font-bold mb-4">${projTitle}</h1>\n      {/* Canlı etkileşimli içerik index.html önizlemesinde render edilmektedir */}\n    </div>\n  );\n}\n\n${appJsContent}`,
        lang: "tsx"
      },
      {
        path: "src/styles/globals.css",
        content: cssContent,
        lang: "css"
      },
      {
        path: "package.json",
        content: JSON.stringify({
          name: projSlug,
          version: "1.0.0",
          private: true,
          type: "module",
          scripts: { "dev": "vite", "build": "vite build", "preview": "vite preview" },
          dependencies: { "react": "^18.3.1", "react-dom": "^18.3.1", "lucide-react": "^0.441.0", "clsx": "^2.1.1" },
          devDependencies: { "@vitejs/plugin-react": "^4.3.1", "vite": "^5.4.2", "tailwindcss": "^3.4.10" }
        }, null, 2),
        lang: "json"
      },
      {
        path: "README.md",
        content: `# ${projTitle}\n\nMini AI tarafından Lovable kalitesinde üretilen modern web uygulaması ve SaaS platformu.\n\n## 🚀 Başlatma\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`,
        lang: "markdown"
      }
    ];

    return {
      chat: `🚀 **${projTitle}** çoklu dosya mimarisi ve canlı önizlemesiyle başarıyla oluşturuldu.`,
      projectName: projSlug,
      projectFiles: convertedFiles,
      code: rawHtml,
      codeType: "html"
    };
  }

  return { chat: text };
}

import JSZip from "jszip";
import { buildVirtualSandboxBundle } from "./lib/virtualModuleResolver";

export function generateVirtualPreviewHtml(files: ProjectFile[], projectName = "Mini SaaS", databaseQueries: string[] = []): string {
  const htmlFile = files.find(f => f.path.toLowerCase().endsWith(".html") || f.content.includes("<!DOCTYPE"));
  if (htmlFile) {
    return injectAIBridge(htmlFile.content);
  }

  return buildVirtualSandboxBundle({
    files,
    projectName,
    databaseQueries
  });
}

export async function exportProjectToZip(files: ProjectFile[], projectName = "mini-saas-project", sqlQueries: string[] = []): Promise<Blob> {
  const zip = new JSZip();

  const packageJson = {
    name: projectName.toLowerCase().replace(/[^a-z0-9_-]/g, "-"),
    private: true,
    version: "0.1.0",
    type: "module",
    scripts: {
      dev: "vite",
      build: "vite build",
      preview: "vite preview"
    },
    dependencies: {
      react: "^18.3.1",
      "react-dom": "^18.3.1",
      "react-router-dom": "^6.26.0",
      "lucide-react": "^0.441.0",
      clsx: "^2.1.1",
      "tailwind-merge": "^2.5.2"
    },
    devDependencies: {
      "@vitejs/plugin-react": "^4.3.1",
      vite: "^5.4.2",
      tailwindcss: "^3.4.10",
      postcss: "^8.4.45",
      autoprefixer: "^10.4.20"
    }
  };
  zip.file("package.json", JSON.stringify(packageJson, null, 2));

  zip.file("vite.config.js", `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});
`);

  zip.file("tailwind.config.js", `/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
`);

  zip.file("postcss.config.js", `export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
`);

  zip.file("index.html", `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${projectName}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`);

  if (!files.some(f => f.path.includes("main.jsx") || f.path.includes("main.tsx"))) {
    zip.file("src/main.jsx", `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
`);
  }

  if (!files.some(f => f.path.includes("index.css"))) {
    zip.file("src/index.css", `@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  margin: 0;
  min-height: 100vh;
}
`);
  }

  for (const f of files) {
    zip.file(f.path, f.content);
  }

  if (sqlQueries.length > 0 && !files.some(f => f.path.includes("schema.sql"))) {
    zip.file("supabase/schema.sql", `-- Supabase PostgreSQL Şeması\n-- Oluşturulma: ${new Date().toLocaleString("tr-TR")}\n\n` + sqlQueries.join("\n\n"));
  }

  zip.file("README.md", `# ${projectName}

Bu proje **Mini AI (Lovable Seviyesi Full-Stack SaaS Motoru)** tarafından otomatik olarak oluşturulmuştur.

## 🚀 Projeyi Çalıştırma:

\`\`\`bash
# 1. Bağımlılıkları yükleyin
npm install

# 2. Geliştirme sunucusunu başlatın
npm run dev
\`\`\`

## 🗄️ Veritabanı Kurulumu:
\`supabase/schema.sql\` dosyasındaki SQL kodlarını Supabase Dashboard -> SQL Editor alanına yapıştırıp çalıştırarak veritabanı tablolarınızı anında oluşturabilirsiniz.
`);

  return await zip.generateAsync({ type: "blob" });
}
