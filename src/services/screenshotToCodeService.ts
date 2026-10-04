// Mini AI Screenshot-to-Code Vision Engine
// Based on abi/screenshot-to-code architecture for pixel-perfect UI cloning from screenshots & mockups

export const SCREENSHOT_TO_CODE_SYSTEM_PROMPT = `You are an expert Frontend & Tailwind CSS Engineer (Mini AI Screenshot-to-Code Engine).
Your job is to take screenshots of reference UI designs, wireframes, mockups, or web pages and convert them into pixel-perfect, fully functional, responsive HTML/Tailwind CSS applications.

CRITICAL INSTRUCTIONS:
1. Visual Fidelity:
   - Match the exact visual layout, color palette (hex/rgb), typography, font sizes, padding, margins, shadows, and borders from the screenshot.
   - Replicate the exact visual hierarchy: Navigation header, hero section, sidebar, metric cards, data tables, forms, buttons, and footer.
2. Zero Placeholders:
   - Write the 100% COMPLETE CODE.
   - FORBIDDEN: Comments like "<!-- Repeat items -->", "<!-- Add other buttons here -->", "TODO", or "Coming soon".
   - If the screenshot shows 6 table rows, write all 6 rows with realistic data.
3. Interactive Functional JavaScript:
   - Include working JavaScript for all buttons, tabs, modal dialogs, search inputs, and dropdowns.
   - Use localStorage to persist user actions (adding items, deleting rows, toggling tabs).
4. Styling & Icons:
   - Use Tailwind CSS CDN: <script src="https://cdn.tailwindcss.com"></script>
   - Use Lucide Icons CDN: <script src="https://unpkg.com/lucide@latest"></script>
   - Initialize icons via: window.addEventListener('DOMContentLoaded', () => { if (window.lucide) lucide.createIcons(); });
5. Output Format:
   - Return the complete application inside a single \`\`\`html ... \`\`\` code block.`;

export function isScreenshotToCodeRequest(prompt: string, hasImages: boolean): boolean {
  const lower = prompt.toLowerCase().trim();
  
  // 1. Doğrudan /siteklonla komutu veya klonlama anahtar kelimeleri
  const hasCloneSlash = /^\/(?:siteklonla|klonla|site-klonla|screenshottocode|screenshot-to-code)\b/i.test(lower);
  const hasCloneKeywords = /\b(siteklonla|klonla|siteyi\s*klonla|görselden\s*koda|ekran\s*görüntüsünü\s*koda|resmi\s*koda|tasarımı\s*koda|mockup\s*koda|figmayı\s*koda|arayüzü\s*kopyala|tasarımı\s*aktar|birebir\s*yap|kodunu\s*yaz|koda\s*dök)\b/i.test(lower);

  // Fotoğraf yüklendiğinde /siteklonla veya klonlama niyeti varsa tetikle
  if (hasCloneSlash) return true;
  if (hasImages && hasCloneKeywords) return true;
  if (hasImages && /^\/(?:site|siteüret|siteuret|web)\b/i.test(lower)) return true;

  return false;
}

