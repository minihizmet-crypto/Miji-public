const ACTION_WORDS = /\b(oluştur\w*|hazırl\w*|hazırla\w*|üret\w*|kaydet\w*|indir\w*|dönüştür\w*|çevir\w*|çevr\w*|yaz\w*|paylaş\w*|export\w*|create\w*|prepare\w*|generate\w*|save\w*|download\w*|convert\w*|write\w*)\b/i;
const ARTIFACT_WORDS = /\b(dosya\w*|file\w*|document\w*|pdf\w*|docx\w*|doc\w*|odt\w*|rtf\w*|epub\w*|xlsx\w*|pptx\w*|csv\w*|txt\w*|md\w*|belge\w*|doküman\w*|kitap dosya\w*|e-kitap\w*|ebook\w*|rapor dosya\w*|indirilebilir\w*)\b/i;
const QUESTION_START = /^(nasıl|niçin|neden|what|how|why|can you explain|bana açıkla|şunu açıkla|ne demek|nedir)\b/i;
const SHORT_CONTINUATION = /^(başla|basla|başlayalım|başlayabilirsin|devam|devam et|devam et lütfen|tamam|tamamdır|olur|evet|yap|yapabilirsin|hadi|go ahead|start|continue|yes|okay|ok)[.!\s]*$/i;
const ASSISTANT_PROMISE = /\b(oluştur\w*|hazırl\w*|hazırla\w*|üret\w*|kaydet\w*|paylaş\w*|create\w*|prepare\w*|generate\w*|save\w*)\b/i;

export function isExplicitArtifactAction(text = "") {
  const value = String(text).trim();
  if (!value || QUESTION_START.test(value) || (/\b(nasıl|how|why|ne şekilde)\b/i.test(value) && /[?？]/.test(value))) return false;
  return ACTION_WORDS.test(value) && ARTIFACT_WORDS.test(value);
}

export function isShortActionConfirmation(text = "") {
  return SHORT_CONTINUATION.test(String(text).trim());
}

export function hasArtifactPromise(text = "") {
  const value = String(text || "");
  return ARTIFACT_WORDS.test(value) && ASSISTANT_PROMISE.test(value);
}

export function shouldForceArtifactToolIntent(task = "", context = "") {
  if (isExplicitArtifactAction(task)) return true;
  const value = String(context || "");
  return isShortActionConfirmation(task) && (
    isExplicitArtifactAction(value) || hasArtifactPromise(value)
  );
}

export function inferContextualToolIntent(task = "", history = []) {
  if (isExplicitArtifactAction(task)) return { tools: true, desktop: false, reason: "explicit-artifact" };
  if (!isShortActionConfirmation(task)) return null;

  const recent = Array.isArray(history) ? history.slice(-12) : [];
  const userAskedForArtifact = recent.some((m) => m?.role === "user" && isExplicitArtifactAction(m.content));
  const assistantPromisedArtifact = recent.some((m) => m?.role === "assistant" && hasArtifactPromise(m.content));
  return userAskedForArtifact || assistantPromisedArtifact
    ? { tools: true, desktop: false, reason: "confirmed-artifact" }
    : null;
}
