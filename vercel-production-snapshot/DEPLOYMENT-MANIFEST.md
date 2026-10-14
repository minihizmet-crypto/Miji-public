# Vercel production deployment manifest

- Project: `miniai`
- Deployment ID: `dpl_3xwRSryd7YYSEAFSX829ojaJreGp`
- Production URL: https://miniai-eta.vercel.app/
- Deployment inspection: https://vercel.com/minihizmet-6025s-projects/miniai/3xwRSryd7YYSEAFSX829ojaJreGp
- Deployment status: READY
- Captured on: 2026-10-14

## Deployment file inventory

The Vercel file tree exposed these API paths under `src/api/`:

- `_mask.js`
- `_mobile-vision.js`
- `_security.js`
- `_store.js`
- `_system-prompt.js`
- `agent.mjs`
- `chat.js`
- `chatrequest.js`
- `mobile-chat.js`
- `mobile-image.js`
- `mobile-search.js`
- `vision-detect.js`

Vercel's file-content endpoint returned truncated payloads for most files in this session, so they have deliberately not been committed as partial/corrupted source. The only complete small wrapper retrieved is `chatrequest.js`, which re-exports `chat.js`.

**This branch is a preservation/inspection branch, not a complete source-code backup.** The original `main` branch was left unchanged. Do not merge this branch as the full production source until the missing files are retrieved completely and compared.
