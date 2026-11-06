// Modelin yanlışlıkla görünür metne sızdırdığı iç içerikleri temizler:
// ham <tool_call> blokları, [MEMORY] notları ve artık <function=...>/<parameter=...> etiketleri.
const COT = /\bthe user('s)? (is|wants|asked|said|message|seems)\b|\bthe system prompt\b|\bthe context (says|mentions)\b|\bI should (use|call|check)\b|\blet me (call|use|check|search)\b/i;
/** Modelin sızdırdığı iç düşünce paragraflarını (Türkçe harf içermeyen İngilizce "The user is asking…") atar. */
export function dropReasoning(t: string): string {
  const en = (p: string) => { const L = p.replace(/[^A-Za-zğüşıöçĞÜŞİÖÇ]/g, "").length, tr = (p.match(/[ğüşıöçĞÜŞİÖÇ]/g) || []).length; return L > 20 && tr / L < 0.015; };
  return String(t || "").split(/\n{2,}/).filter((p) => !(COT.test(p) && en(p))).join("\n\n").trim();
}

export function stripInternalText(raw: string): string {
  return dropReasoning(String(raw || ""))
    .replace(/<tool_calls?>[\s\S]*?(?:<\/tool_calls?>|$)/gi, "")
    .replace(/<\/?(?:function|parameter)(?:=[^>]*)?>/gi, "")
    .replace(/\[MEMORY\][\s\S]*?(?:\[\/MEMORY\]|\n\s*\n|$)/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
