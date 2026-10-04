# Canlı Güncelleme Notu — 09.09.2026 (ikinci seans)

**Canlı:** miniai-eta.vercel.app (deploy token env üzerinden, repoya YAZILMAZ)
Önceki bundle: index-BXIwO6Tu.js

## Bu seansta yapılanlar (kullanıcının "Index (1)" isteği üzerine)
1. `/storage/emulated/0/Download/Index (1)` → `src/pages/Index.tsx` (yedek: `Index.tsx.bak-*`). Yeni versiyon.
2. **Favicon/Chrome logo:** `Download/1000004212.png` (1024x1040 RGBA şeffaf) → `public/mini-favicon.png` (index.html zaten orayı gösteriyor). Ayrıca `public/model-logo.png` eklendi.
3. **Model logoları:** `ai-chat-input.tsx` `ModelIcon` isMiniModel dalı → `/model-logo.png` img.
4. **Marka:** "Ahmet Avcı" görünen kredileri → "Mini AI Inc özel geliştirildi":
   - `lib/builderPrompt.ts`, `lib/system-prompt.md`, `claude-opus-4.8.md`, `pages/ApiDocs.tsx`, `pages/Auth.tsx`, `pages/Landing.tsx`, `pages/ParticleTextPage.tsx` (varsayılan metin "Mini AI Inc").
5. **Üst metinler:** `components/PricingDialog.tsx` "Yeni zeki modelimiz: Joy 5" satırı silindi; `components/UserProfilePopover.tsx` "25 Gün Ücretsiz PRO" kampanya bloğu silindi (40 satır); `lib/credits.ts` demoMessage → "PRO Plan aktif!".
6. **Think:** mevcut effort sistemi kullanıldı (yeniden oluşturulmadı). default Medium (effortIndex=1), DynamicBarsIcon 3 bar, Medium/Max → DÜŞÜNME MODU directive. MessageItem thinking bloğu render ediyor.
7. **Caret fix:** `components/MessageItem.tsx` typewriter (sil+yeniden yaz) kaldırıldı; metin doğrudan gösteriliyor; caret artık gerçek `isStreaming` prop'u ile (akış biterken kaybolur). `isChatDone` state temizlendi.

## Bilerek dokunulmayanlar (kullanıcıya bildirildi — onay bekliyor)
- `components/UserProfilePopover.tsx` L69-71: kurucu/VIP tespiti `user?.name === "Ahmet Avcı"`. Silinirse kurucu admin/VIP erişimi kaybolur. Silmek için kullanıcı onayı gerek.
- `lib/saasTemplates.ts`: örnek veri ('Ahmet Yılmaz', 'Ahmet Usta') — marka değil.

## Deploy ederken
- `cd /root/miniai-work/miniai-guncel-kod && npm run build && VERCEL_TOKEN=... node deploy_to_vercel.mjs`
- Token repoya KAYDEDİLMEZ (sadece env).
- Doğru proje `/root/miniai-work/miniai-guncel-kod` (bölünmüş video + chatrequest). ESKİ `/root/miniai-guncel-kod` KULLANMA.
- Video testi: kullanıcı "söylemeden video testi yapma" dedi → YAPMA.

## Doğrulama komutları
- `curl -s -o /dev/null -w "%{http_code}" https://miniai-eta.vercel.app/` → 200
- bundle: `curl -s .../ | grep -oE "index-.*js"`
- `grep -ci "Ahmet Avc" bundle.js` → 1 (sadece VIP tespiti)
- `grep -ci "Mini AI Inc"` → 3; `"PRO Plan 25"` → 0; `"25 Gün Ücretsiz"` → 0
- `/model-logo.png` ve `/mini-favicon.png` → 200 (559418 byte)

## 09.09.2026 üçüncü seans (sesli mod düzeltmeleri)
8. **Düşünme toggle (görünür):** `ai-chat-input.tsx` toolbar'a "Düşünme Açık/Kapalı" butonu (+ BrainCircuit). `isThinking = efforts[effortIndex] !== "Low"`, default Medium=Açık. Tıklayınca Low↔Medium. Mevcut effort (cycleEffort) da duruyor. Lucide import'a BrainCircuit eklendi.
9. **Welcome caret:** `MessageList.tsx` `{!welcomeDone && caret}` → `{welcomeText && caret}` — yazarken VE silerken caret görünür.
10. **Model logo piksel:** `public/model-logo.png` 1024'lük geniş şeffaf kenarlı görselden → sıkı kırpılmış 96px (Pillow ile). mini-favicon/avatar/logo → 512 sıkı kare. ModelIcon `object-cover`→`object-contain` + saydam olmayan zemin için hafif bg. NOT: Pillow için `pip install --break-system-packages Pillow` (PEP668).
11. **Sesli mod kimlik:** `VoiceMode.tsx` VOICE_PERSONA'ya kural 7 eklendi: "kim yaptı → Beni Mini AI Inc şirketi özel olarak geliştirdi". Frame bekleme 350→150ms.
12. **Vision fallback/hız:** `roboflowVisionService.ts`: fallback "Kameradaki görüntüyü net çözümleyemedim."; Roboflow timeout 900→700ms; DeepVision timeout 3500→2200ms, max_tokens 120→80.

Deploy token env üzerinde, repoya YAZMA. Build = `npm run build`. Deploy bazen api.vercel.com timeout verir → tekrar dene (idempotent).

## 09.09.2026 dördüncü seans (kimlik + düşünme görünürlüğü)
13. **Ana chat kimlik garantisi:** `Index.tsx` 1448-1452: `brandIdentity` const'i eklenip `systemPrompt`'a append edildi — "Mini AI Inc şirketinin mühendislik ekibi özel geliştirdi; 'Ahmet Avcı' asla deme". builderPrompt etc. zaten vardı, artık her ana chat cevabı garanti.
14. **Düşünme görünür:** `MessageItem.tsx` think `<details>` artık `open` (varsayılan açık) — "X saniye düşünüldü" içeriği açık görünüyor.
15. **Voice "Ahmet Avcı" kök neden:** `VoiceMode.tsx`'te VOICE_PERSONA daha önce KULLANICI mesajı olarak gönderiliyordu → model onu zayıf/ihmal edebiliyor, "Ahmet Avcı" diyordu. Artık `{role:"system"}` mesajı olarak gönderiliyor (satır 502) + kural 7/8 güçlendirildi (asla Ahmet Avcı deme, "farklı talimat" bahanesiyle reddetme).
16. **Not:** Deploy edilen uygulamada sesli prompt tek dosya `VoiceMode.tsx`; ayrı "v3"/prompt-voice projesi yok (yalnızca node_modules/zod/v3). Model yine Ahmet Avcı derse kök backend `/chatrequest` (Supabase edge fn) tarafındadır — frontend'den oraya tam müdahale edilemez.

Son bundle: index-DZseBcTY.js

## 09.09.2026 beşinci seans (düşünme kök neden + kimlik)
Screenshot analizi (OCR): "5 saniye düşünüldü" + açık think bloğu görünüyordu — düşünme üretiliyor ama görünmüyordu/üzülüyor.
17. **Düşünme kök neden:** varsayılan model "joy" core-mini listesinde değildi (`isCoreMiniModel` satır ~1532) → effort direktifi backend'e hiç gitmiyordu → think bloğu üretilmiyordu. FIX: `joy` core listesine eklendi + `selectedEffort` default "Low"→"Medium" (satır ~1521). Artık varsayılan "Düşünme Açık" (effortIndex=1) gerçekten think bloğu üretir.
18. **Şirket adı (kendini tanıtma):** `brandIdentity` genişletildi — "adın ne/sen kimsin" diye sorunca "Ben Mini AI'yım, Mini AI Inc. şirketinin yapay zeka asistanıyım" ve Mini AI Inc söyle; "kim yaptı"→Mini AI Inc mühendislik ekibi.
19. **Bundle ismi deseni:** `index-[A-Za-z0-9]+-` (sonda `-` var) — grep regex'i `[A-Za-z0-9]*` kaçırır. Bundle ör: index-DRgTd1H-.js.

Son bundle: index-DRgTd1H-.js

## 09.09.2026 altıncı seans (GERÇEK KÖK NEDEN: backend)
**Kök neden zinciri:** ana chat & ses `/chatrequest`→`/api/chat.js`. `aiProviderService.ts` requestProxy `messages.filter(role!=="system")` ile TÜM system mesajlarını siliyor + `/api/chat.js` cleanMessages de system siler → frontend'deki tüm kimlik/düşünme direktifleri modeli HİÇ görmez. Backend kendi MINI/JOY5_SYSTEM_PROMPT'ini koyuyor (api/system-prompt.js).
20. **Şirket adı:** `api/system-prompt.js` MINI_SYSTEM_PROMPT + JOY5_SYSTEM_PROMPT güncellendi → "geliştirici Mini AI Inc., Ahmet Avcı DEĞİL, kim yaptı→'Beni Mini AI Inc. şirketinin mühendislik ekibi özel geliştirdi'". Ayrıca generate-site edge fn MINI_PERSONA'da "Ahmet avcı tarafından yapıldın... Ben Mini'yim Ahmet avcı yaptı" vardı (src'de hardcode) — frontend path'te generate-site fallback kullanılıyor ancak asıl cevap genelde /chatrequest'dan. 
21. **Düşünme:** `api/chat.js` artık req.body.effort'a göre system'e DÜŞÜNME directive ekliyor; `aiProviderService.ts` executeMultiProviderChat opts.effort'u requestProxy body'sine taşıyor. (Not: joy/nvidia kimi modeli ` thinking` etiketi üretmiyor; içerik reasoning üreten modellerde görünür, "X saniye" başlığı süre bazlı.)
22. **E2E DOĞRULANDI:** POST /chatrequest {model:"joy", "seni kim geliştirdi?"} → `"Beni Mini AI Inc. şirketinin mühendislik ekibi özel olarak geliştirdi."` ✓ (backend tarafı düzeltilince önbellekten açar da cevap doğru gelir.)

Son bundle: index--HDsEDnO.js

## 09.09.2026 yedinci seans (vizyon "görüntüyü seçemiyorum" bug)
23. **Kök neden:** roboflowVisionService.ts zaman aşımları çok kısaydı → vizyon hep timeout olup fallback dönüyordu: Roboflow 700ms, deep vision 2200ms. Sesli asistan bu fallback'i "Selam Mini! Görüntünü seçemiyorum, bulanık..." olarak seslendiriyordu. FIX: roboflow 700→3500ms, deep vision 2200→15000ms, max_tokens 80→400.
24. Bundle: index-Bm5GEvlE.js'te max_tokens:400 doğrulandı (canlı).

## 09.09.2026 sekizinci seans (logo + şirket adı + agent mode canlı)
- **Logo:** favicon/icon-192/icon-512/vercel.svg/og-image.png → Mini AI resmi logosu (merciup.com/logos/miniai-logo-transparent.webp). Site başlığı "Mini AI".
- **Şirket adı:** backend system prompt'ları zaten günceldi (Altıncı seans, madde 20/21) — "Beni Mini AI Inc. şirketinin mühendislik ekibi özel olarak geliştirdi." Doğrulandı.
- **Agent mode E2E:** agentMode flag'i artık `streamAgentSession` → `/api/agent` (sandbox'da run/file-edit) path'ine taşındı; `/chatrequest` LLM path'inden AÇIKÇA ayrık. Canlıda 401 (sandbox API key yok) → UI "Ajan sunucusu hazır değil (401)" toast'ı gösterir, sessiz fallback YOK.
- **Deploy:** VERCEL_TOKEN yenilendi (eski token geçersizdi), `vcp_7LhV...` ile deploy başarılı.
- **Canlı URL:** https://miniai-eta.vercel.app (bundle index-BiGmNFdT.js, "Ajan modu AÇIK" metni canlıda doğrulandı ✓)
