# DOGRU PROJE — deploy notlari (2026-09-09)

## Hangi proje guncel?
- **DOGRU (guncel):** `/root/miniai-work/miniai-guncel-kod` (zip'ten acilan: `/root/miniai-work/miniai-guncel-kod.zip`)
  - Bölünmüş video: `api/generate-video.js` + `api/video-status.js`  (canli miniai-eta ile ayni)
  - `api/chatrequest.js` var
  - Frontend: `/api/generate-video` + `/api/video-status` cagiriyor
- **ESKI (yanlis):** `/root/miniai-guncel-kod` — tek `api/video.js` + chatrequest yok. KULLANMA.

## Deploy öncesi yapilan hazirlik (guncel projede)
1. `.env` eski projeden kopyalandi (VITE_AI_SUPABASE_URL, VITE_AI_SUPABASE_PUBLISHABLE_KEY).
2. `src/integrations/supabase/client.ts` duzeltildi:
   `SUPABASE_URL = VITE_AI_SUPABASE_URL || 'https://dhryhmkhdelwuzowyjbo.supabase.co'`
   (Yoksa `createClient(undefined)` import-aninda "supabaseUrl is required" firlatir -> beyaz ekran.)
3. `npm install` (749 paket) + `npm run build` -> `dist/` OK (index-BJBCF9q8.js).
4. Dogrulandi: bundle'da fallback URL var, key gomulu, white-screen yok.

## Deploy etmek icin
- Script: `deploy_to_vercel.mjs` (dist + api birlestirir, chatrequest route koyar).
- Gerekli: `VERCEL_TOKEN` env (kullanici onayi + token lazim).
- Hedef: `miniai-eta.vercel.app` (projectId prj_Do4QtKiDoTFHCj92GDyrWAjFRfIj, team_0b30Bs1z7AWleAIbwhmkiDrN, name miniai).

## Deploy sonrasi canli test
- GET / -> HTTP 200
- POST /api/generate-video -> 202 {videoId,taskId,status:queued}
- GET /api/video-status?video_id=... -> completed/progress:100/url
- POST /chatrequest -> sohbet cevabi
