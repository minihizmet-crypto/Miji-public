import test from "node:test";
import assert from "node:assert/strict";
import { inferContextualToolIntent, isExplicitArtifactAction, shouldForceArtifactToolIntent } from "./agent-intent.mjs";

test("açık kitap/PDF/dosya üretme isteği araçlı göreve yönlenir", () => {
  assert.equal(isExplicitArtifactAction("Bölüm bölüm bir kitap dosyası hazırla ve PDF olarak paylaş."), true);
  assert.deepEqual(inferContextualToolIntent("PDF dosyası oluştur"), {
    tools: true,
    desktop: false,
    reason: "explicit-artifact",
  });
});

test("yalnızca açıklama isteyen PDF sorusu dosya üretimine zorlanmaz", () => {
  assert.equal(isExplicitArtifactAction("PDF dosyası nasıl oluşturulur?"), false);
  assert.equal(inferContextualToolIntent("PDF dosyası nasıl oluşturulur?"), null);
});

test("kısa başla/devam yanıtı geçmişteki kullanıcı dosya isteğini devralır", () => {
  const history = [
    { role: "user", content: "Bana bölümler halinde bir kitap dosyası hazırla, PDF'e çevireyim." },
    { role: "assistant", content: "Metni hazırlayacağım ve dosyayı paylaşacağım." },
  ];
  assert.deepEqual(inferContextualToolIntent("başla", history), {
    tools: true,
    desktop: false,
    reason: "confirmed-artifact",
  });
});

test("assistant'ın açık dosya üretme sözü kısa onayda araçlı göreve dönüşür", () => {
  const history = [{ role: "assistant", content: "Bir kitap dosyası hazırlıyorum, sonra PDF olarak paylaşacağım." }];
  assert.equal(inferContextualToolIntent("devam et", history)?.tools, true);
});

test("bağlamsız kısa başla mesajı yeni dosya üretimi sayılmaz", () => {
  assert.equal(inferContextualToolIntent("başla", []), null);
});

test("otomatik mod geçmişteki dosya vaadi üzerine gelen başla mesajını ajan işine yönlendirir", () => {
  assert.equal(shouldForceArtifactToolIntent("başla", "Asistan: Bir kitap dosyası hazırlıyorum ve PDF olarak paylaşacağım."), true);
  assert.equal(shouldForceArtifactToolIntent("başla", "Kullanıcı: bugün hava nasıl?"), false);
});

test("yalnızca sohbet içinde yaratıcı metin yazma araç görevi sayılmaz", () => {
  assert.equal(isExplicitArtifactAction("Bana kısa bir masal yaz."), false);
});
