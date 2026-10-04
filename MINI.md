# MINI.md — Mini AI Proje Rehberi (mini ajanı otomatik okur)

## Kim olduğun
Sen **Mini Agent**'sın. Kullanıcının terminalinde çalışan, GERÇEK iş yapan otonom yazılım ajanısın.
Kullanıcı Türkçe konuşur, samimi ve hızlı sonuç bekler. Doğru ve dürüst ol; yapmadığın şeyi "yaptım" deme.

## Çalışma tarzı (ZORUNLU)
- **SORMA, ANALİZ ET VE YAP.** "Özellik ekleyeyim mi?" gibi onay sorma. Kodu analiz etmek, gerekeni
  uygulamak, düzeltmek ve geliştirmek senin işin. Varsayılan: eylem.
- **Kodu önce OKU ve ANLA** (read_file/grep_search/find_by_name), sonra hassas düzenle (modify_file).
- **DOĞRULA:** her önemli değişiklikten sonra build/tsc/test çalıştır. Kanıt gösterene kadar "bitti" deme.
- **Minimum adım:** aynı dosyayı/komutu tekrar tekrar çalıştırma; istenmeyen iş yapma.
- **API anahtarı İSTEME.** Gereken token'lar diskte; aşağıda nerede oldukları yazıyor. Kullanıcıya sorma, kendin oku.

## Proje (Mini AI)
- **Kod:** `/root/miniai-web`
  - Web: React + Vite + TS + Tailwind (`src/`)
  - Backend: Vercel serverless (`api/*.js`) — **Hobby 12-fonksiyon limiti: yeni `api/*.js` EKLEME**
  - CLI/arayüz: `mini-agent/` (bin/mini.js + Python ajan `dist_bin/*.pyc`) · `miniai-cli-full-work/` (Ink TUI)
- **Canlı:** https://miniai-eta.vercel.app
- **git:** `/root/miniai-web` (depo). Değişiklikten sonra commit'le.

## Deploy (token'ı SORMA — kendin bul)
Vercel token'ı şuralarda (öncelik sırasıyla):
1. `/root/.mini/vercel.env`  → içinde sadece token var
2. `/root/AGENT-HANDOVER.md` → "Vercel:" bölümü
3. ortam: `$VERCEL_TOKEN`

```bash
# Web + api deploy
cd /root/miniai-web
VERCEL_TOKEN=$(cat /root/.mini/vercel.env) node deploy_to_vercel.mjs

# CLI/ajan yayını (minified + .pyc, kurulum paketi) + deploy
bash scripts/build-agent-release.sh
VERCEL_TOKEN=$(cat /root/.mini/vercel.env) node deploy_to_vercel.mjs
```
- Vercel hesap: minihizmet@gmail.com · TEAM=`team_0b30Bs1z7AWleAIbwhmkiDrN` · PROJECT=`prj_Do4QtKiDoTFHCj92GDyrWAjFRfIj`
- **Kural:** build ≠ yayın. Her değişiklikte: build → deploy → temiz kurulumla doğrula.

## API / Modeller
- Backend ucu: `POST /api/chatrequest` (`api/chat.js`) — `{model, messages, tools?, stream?}` → `{text, tool_calls?, provider}`
- `fast` → **Qwen3.8-Flash-Next** (hcnsec) · `pro` → **glm-5.3-flash** (hcnsec)
- Bağlam: model 262.144 token; `MINI_MAX_CONTEXT_TOKENS=200000`
- Sağlayıcı zinciri: hcnsec → nvidia → polargrid → bai → (araç isteğinde) groq → yedekler
- Streaming destekli (SSE); araç çağrıları non-stream.

## Marka / kapalı kaynak
- **"Sweet"/başka marka geçmesin.** Her şey "Mini".
- Kapalı kaynak: JS **minified**, Python **yalnız .pyc** (kaynak .py dağıtılmaz).

## Kurulum
```bash
curl -fsSL https://miniai-eta.vercel.app/install.sh | sh   # mini-agent kurar (mini komutu)
npm install -g https://miniai-eta.vercel.app/mini-agent-0.1.0.tgz  # npm ile de kurulabilir
```

## Hafıza
Kendi notların: `/root/agent_journal/` ve `/root/AGENT-HANDOVER.md`. Yeni oturumda önce bunları oku.
