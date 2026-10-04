# PLAN — Lovable-vari Mini Arayüzü (kendi cihazında çalıştır → sonra Vercel)

Durum: Mevcut ajan (api/agent.mjs), tek-kalıcı-masaüstü, checkpoint/resume, canlı yayın (`/site/<id>`), Roboflow görsel analizi ÇALIŞIYOR. Bu plan SADECE FRONTEND'i Lovable hissine getirir; çalışan motoru bozmaz.

## 1. Yerel çalıştırma (senin cihazında)
```bash
cd /root/miniai-web      # (kendi cihazına kopyaladıysan orada)
npm install              # ilk seferde
npm run dev              # Vite → http://localhost:8080
```
- `vite.config.ts` port = **8080**. Ajan `/api/agent` çağrıları localde **çalışmaz** (Vercel fonksiyonu yok) → iki seçenek:
  - (a) `vercel dev` ile local serverless (token ile) → API'ler çalışır.
  - (b) Vite proxy: `/api/*` isteklerini canlıya yönlendir (vite.config server.proxy).
- **Öneri:** geliştirme sırasında (b) ile canlı API'ye bağlan (hızlı), finalde Vercel deploy.

## 2. Hedef düzen (Lovable benzeri, 3 panel)
```
┌──────────────┬──────────────────────────────────────────────┬───────────────────────┐
│ SOL SIDEBAR  │ ORTA (BİLDİRİM/CHAT)                         │ SAĞ (ÖNİZLEME)         │
│ • Mini logo  │ • Büyük prompt: "Ne yapmak istersin?"        │ Sekmeler:              │
│ • + Yeni proje│ • Ajan akışı: Düşünüyor/Plan/Araç/Kod/Diff  │ ‹Önizleme› ‹Kod›      │
│ • Projeler   │ • Yanıt (akışlı) + "Yayınla" butonu          │ • iframe canlı site    │
│   (geçmiş)   │ • Onay (Çalıştır/Atla) boncukları            │ • dosya ağacı + kod/diff│
│ • Kullanım   │ • Alt: model(Mini) · düşünme · gönder        │ • 'Canlı Link' kopyala │
└──────────────┴──────────────────────────────────────────────┴───────────────────────┘
```
- ÜST BAR: proje adı · **Yayınla** (canlı link) · **Paylaş** · tema.
- Ajan butonu YOK; her mesaj ajana gider.

## 3. Mevcut bileşenlerden yeniden kullanım (sıfırdan değil)
| Lovable parçası | Bizde karşılığı | İş |
|---|---|---|
| Sol proje listesi | `ProjectHistorySidebar.tsx` | Lovable stiline sadeleştir |
| Chat thread | `MessageList.tsx` + `MessageItem.tsx` + `DevinAgentView.tsx` + `ui/ai-agent-response.tsx` | Sadeleştir, düşünme/plan/tool pill'leri |
| Terminal/tool görünümü | `ui/bash-tool.tsx` | Aynen kullan |
| Kod/diff | `ui/ai-diff.tsx` + `ProjectFileTree.tsx` | Sağ panele taşı |
| Önizleme | `MultiFileSandboxPreview.tsx` / iframe | Canlı `/site/<id>` göster |
| Yayın | `lib/cloudflarePublish.ts` + `/site/:id` | "Yayınla" butonu |
| Prompt kutusu | `ui/ai-chat-input.tsx` / `ChatBottomBar.tsx` | Lovable tarzı tek büyük kutu |

## 4. Aşamalar (her aşama sonunda local test)
- **M1 — İskelet:** 3-panel layout + üst bar (mevcut mantık korunur). `Index.tsx` yeniden düzenlenir.
- **M2 — Sol sidebar:** logo, "+ Yeni proje", projeler/geçmiş, kullanım/kredı alt blok.
- **M3 — Orta chat:** büyük prompt → ajan akışı (thinking/plan/tool/verify) → yayınla butonu.
- **M4 — Sağ panel:** Önizleme/Kod sekmeleri (iframe + dosya ağacı + diff).
- **M5 — Cila:** boş durum ("Ne yapmak istersin?" + örnekler), yükleniyor animasyonları, kısayollar, tema (dark).
- **M6 — Deploy:** `npm run build` → Vercel (`miniai` projesi). Motor/kimlik maskeleme/yayın aynen korunur.

## 5. KORUNACAK KURALLAR (bozma!)
- Kimlik gizleme: gerçek model adı ASLA gösterilmez ("Mini").
- Ajan butonu yok; her mesaj ajan.
- Siyah "+" (Dosya/kamera) butonu yok.
- Canlı yayın `/site/<uuid>` (SPA fallback vercel.json'da).
- Secret'lar Vercel env'de; git'e asla.
- Ajan bundle: esbuild **banner** ile (api/agent.mjs).
- Ajan konuşmaları geçmişe kaydedilir.

## 6. Riskler / dikkat
- `Index.tsx` çok büyük (~3000 satır) → düzenlerken parça parça git, her adımda `npm run build` ile derleme kontrolü.
- Tema Tailwind mevcut; yeni bileşenlerde mevcut token'ları kullan (tutarlılık).
- Localde API yok → ya `vercel dev` ya proxy.
