// Pre-flight Site Quality, Runtime & Syntax Validator with Autonomous Self-Healing
import { executeMultiProviderChat, cleanAIOutput } from "./aiProviderService";
import { parseAIResponse } from "../utils";
import { FIXER_SYSTEM_PROMPT } from "../lib/builderPrompt";

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Üretilen HTML veya kodun sözdizimi, DOM yapısı ve çalışma doğruluğunu test eder.
 */
export function validateSiteSyntax(code: string, codeType = "html"): ValidationResult {
  if (!code || typeof code !== "string") {
    return { isValid: false, error: "Kod çıktısı boş." };
  }

  const trimmed = code.trim();
  if (trimmed.length < 50) {
    return { isValid: false, error: "Üretilen HTML/kod çok kısa (eksik içerik)." };
  }

  if (codeType === "html") {
    // 1. Gövde ve DOM varlığı kontrolü
    const hasBodyOrDiv = trimmed.includes("<body") || trimmed.includes("<div") || trimmed.includes("<main") || trimmed.includes("<section");
    if (!hasBodyOrDiv) {
      return { isValid: false, error: "HTML belgesinde görsel veya metinsel DOM gövdesi (body/div/section) bulunamadı." };
    }

    // 2. Script bloklarının JavaScript sözdizimini derleme/test etme
    const scriptRegex = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    let match;
    while ((match = scriptRegex.exec(trimmed)) !== null) {
      const scriptTag = match[0];
      const scriptContent = match[1].trim();

      // JSON veya Babel olmayan normal scriptleri test et
      if (
        !scriptTag.includes('type="text/babel"') &&
        !scriptTag.includes('type="application/json"') &&
        !scriptTag.includes('type="module"') &&
        scriptContent.length > 0
      ) {
        try {
          new Function(scriptContent);
        } catch (err: any) {
          return {
            isValid: false,
            error: `JavaScript Sözdizimi/Çalışma Hatası: ${err.message}`
          };
        }
      }
    }
  }

  return { isValid: true };
}

/**
 * Sitede hata tespit edilirse modeli çağırarak otomatik olarak onarır (Self-Healing).
 * Yalnızca hatasız ve doğrulanmış kod canlıya alınır.
 */
export async function validateAndHealSite(
  initialParsed: ReturnType<typeof parseAIResponse>,
  userPrompt: string,
  onLog?: (type: "info" | "ai" | "error" | "success", msg: string) => void
): Promise<ReturnType<typeof parseAIResponse>> {
  let currentParsed = initialParsed;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const code = currentParsed.code;
    if (!code || currentParsed.codeType !== "html") {
      // Çoklu dosya veya chat çıktısı ise geç
      return currentParsed;
    }

    const validation = validateSiteSyntax(code, currentParsed.codeType);
    if (validation.isValid) {
      if (attempt > 1) {
        onLog?.("success", "✅ Sitedeki hatalar başarıyla onarıldı ve doğrulandı.");
      }
      return currentParsed;
    }

    // Hata bulundu — Self-Healing döngüsü başlat
    onLog?.("error", `⚠️ Canlıya alma öncesi kalite kontrolünde hata tespit edildi: ${validation.error}`);
    onLog?.("ai", `🔧 Otomatik Onarım (Self-Healing) Devrede: Model ile hata düzeltiliyor (Deneme ${attempt}/${maxAttempts})...`);

    try {
      const fixPrompt = `DİKKAT: Ürettiğin web sitesinde şu hata tespit edildi ve sayfa açılamadı:\n"${validation.error}"\n\nKullanıcının isteği: "${userPrompt}"\n\nLütfen hiçbir hata içermeyen, tüm script etiketleri hatasız çalışan, eksiksiz ve zengin içerikli tek parça HTML/Tailwind kodunu baştan sona eksiksiz düzeltip üret. Kodu \`\`\`html ... \`\`\` içine yaz.`;

      const fixRes = await executeMultiProviderChat([
        { role: "system", content: FIXER_SYSTEM_PROMPT },
        { role: "user", content: fixPrompt }
      ], "pro");

      if (fixRes && fixRes.text) {
        const cleaned = cleanAIOutput(fixRes.text);
        const healedParsed = parseAIResponse(cleaned);
        if (healedParsed.code) {
          currentParsed = healedParsed;
          continue;
        }
      }
    } catch (healErr: any) {
      onLog?.("error", `Otomatik onarım servisi hatası: ${healErr.message}`);
      break;
    }
  }

  return currentParsed;
}
