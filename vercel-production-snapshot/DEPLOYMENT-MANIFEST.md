# Vercel production deployment manifest

- Project: `miniai`
- Deployment ID: `dpl_3xwRSryd7YYSEAFSX829ojaJreGp`
- Production URL: https://miniai-eta.vercel.app/
- Deployment status: READY
- Inspected on: 2026-10-14

## Deployment file inventory

Vercel's file tree listed these API paths under `src/api/`:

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

## What is preserved in this branch

The Vercel file-content endpoint truncated most source responses. To make progress without saving corrupted partial files, the small API source files in `vercel-production-snapshot/src/api/` were copied from the repository's existing `main` branch (`api/`), not verified byte-for-byte against the deployed files. `chatrequest.js` was retrieved completely from the deployment and is a 37-byte re-export of `chat.js`.

The oversized `agent.mjs` could not be copied fully into this snapshot; its existing repository version remains at [`api/agent.mjs`](https://github.com/minihizmet-crypto/Miji/blob/main/api/agent.mjs).

**This branch is an inspection/comparison branch, not a verified full backup of production.** The original `main` branch was not changed. Compare the files against the deployed source before merging or deploying this snapshot.
