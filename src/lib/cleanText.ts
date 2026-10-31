// Modelin yanlışlıkla görünür metne sızdırdığı iç içerikleri temizler:
// ham <tool_call> blokları, [MEMORY] notları ve artık <function=...>/<parameter=...> etiketleri.
export function stripInternalText(raw: string): string {
  return String(raw || "")
    .replace(/<tool_calls?>[\s\S]*?(?:<\/tool_calls?>|$)/gi, "")
    .replace(/<\/?(?:function|parameter)(?:=[^>]*)?>/gi, "")
    .replace(/\[MEMORY\][\s\S]*?(?:\[\/MEMORY\]|\n\s*\n|$)/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
