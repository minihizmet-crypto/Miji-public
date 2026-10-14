// Model kimliği maskeleme.
//
// KURAL: Sağlayıcı adı/model adı (qwen, glm, gemini, gpt, llama, ...) istemciye ASLA sızmaz.
// Akıştaki (SSE) `model` alanı her zaman "Mini" olarak gönderilir.
//
// Bu modül küçük ve saf (yan etkisiz) tutulur ki test edilebilsin: tools/test-mask.mjs

export const MASK_MODEL = "Mini";

/** Bir nesnenin `model` alanı varsa "Mini" yapar (yerinde). Nesneyi döndürür. */
export function maskObject(obj) {
  if (obj && typeof obj === "object" && "model" in obj) obj.model = MASK_MODEL;
  return obj;
}

/** Bir SSE satırı JSON ise `model` alanını maskeler; değilse satırı aynen döndürür. */
export function maskSseLine(line) {
  const t = String(line).trim();
  if (!t.startsWith("data:")) return line;
  const payload = t.slice(5).trim();
  if (!payload || payload === "[DONE]") return line;
  try {
    const j = JSON.parse(payload);
    if (j && typeof j === "object" && "model" in j) {
      maskObject(j);
      return "data: " + JSON.stringify(j);
    }
  } catch {
    /* JSON değil: dokunma */
  }
  return line;
}

/**
 * Satır sınırında tamponlayan maskeleyici. Upstream parçaları satır ortasında bölünebildiği için
 * ham parçayı doğrudan değiştirmek JSON'u bozar; bu yüzden yalnızca tamamlanmış satırlar çıkar.
 */
export function makeLineMasker() {
  let tail = "";
  return {
    /** @param {string} text @returns {string} maskelenmiş, tamamlanmış satırlar */
    push(text) {
      tail += text;
      let out = "";
      let nl;
      while ((nl = tail.indexOf("\n")) >= 0) {
        out += maskSseLine(tail.slice(0, nl)) + "\n";
        tail = tail.slice(nl + 1);
      }
      return out;
    },
    /** Kalan (newline'sız) tamponu boşaltır. */
    flush() {
      const out = tail ? maskSseLine(tail) : "";
      tail = "";
      return out;
    },
  };
}
