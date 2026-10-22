# MiniAI deployment audit — 2026-10-22

## Scope and confidence

This is a static triage note based on the GitHub `main` files and the Vercel deployment file tree for deployment `dpl_G8EjKgmUpL7rP1x2riyHmn2Dbis5`. It is **not** a complete source-to-deployment diff: the deployment-file-content endpoint truncates file payloads, and the deployment is CLI-sourced rather than linked to a recorded Git commit. No secrets or live data were read or changed.

## Findings

### P0 — Confirm request authorization on every paid-provider proxy
- `api/chat.js` imports and calls the shared `gate()` security layer.
- `api/mobile-chat.js` calls PolarGrid (and sometimes HCNSEC) using server-side API keys but does not import or call `gate()`. Its protection is an in-memory IP counter (`LIMIT = 20`) that is local to a serverless instance and can reset across instances/restarts.
- This is a meaningful cost-abuse surface if the route is publicly reachable. Do not blindly add `gate()` without a compatibility plan: the current web client sends `Bearer anon`, which is not a valid `API_KEYS` value, and `OWNER_ONLY` defaults to on. First decide the intended product policy (owner-only, authenticated users, or public guest chat) and implement matching server-side authentication/quotas.

### P1 — Shared security gate defaults to owner-only
- `api/_security.js` defaults `OWNER_ONLY` to `1` and has a fallback owner IP of `84.51.9.83`.
- Non-owner requests in this mode are denied and accumulate risk, potentially resulting in an IP ban. The fallback IP is not a secret, and can become stale. Verify the actual Vercel environment's `OWNER_IPS` and `OWNER_ONLY` values before changing anything.

### P1 — Serverless in-memory limits are not global
- Both the shared security module and chat handlers use per-instance `Map` buckets. They are useful as a local guardrail but do not enforce a global quota across Vercel instances.
- If public guest chat is intended, use a durable/shared rate-limit store and an explicit budget/abuse policy.

### P1 — Deployment provenance needs to be established
- The inspected deployment is `READY`, targets production, was uploaded via CLI, and has no Git source metadata in the returned deployment record.
- The Vercel project currently reports `live: false`. Do not assume this deployment is the active production app or that it matches GitHub `main`.
- Capture the exact source commit or deployment bundle, compare critical routes, then build/test a known commit before assigning production aliases.

### P2 — Root package advertises a missing CLI entrypoint
- Root `package.json` declares `bin.miniai = cli/miniai.mjs`, but that path was absent from the deployment file tree.
- The actual CLI entrypoint exists at `mini-agent/bin/mini.js`, and `mini-agent/package.json` declares its own `mini` binary. Choose one supported install path and align the root package metadata/docs rather than silently pointing at a different binary.

### P2 — Agent source is excluded from Vercel upload
- Root `.vercelignore` excludes `api/agent-source.js`; the inspected deployment also lacks that path and includes `api/agent.mjs`.
- This may be intentional (compiled bundle is deployed), but source-of-truth and reproducible build instructions should be documented. Do not remove the ignore rule until confirming whether the source file is sensitive or required at runtime.

### P2 — Database policy changes require a separate review
- Previous inspection raised concerns about broad public policies on the `sites` table/storage. This note does not independently validate the live Supabase policies.
- Do not change RLS or storage policies without checking the live policy definitions and testing publish/view/edit flows against a staging project.

### P0/P1 — Feature project environment is incomplete compared with the working MiniAI project
- The Vercel environment-variable **names only** were compared; values were not decrypted or copied.
- `miniai-site-feature-updated` exposes only six variables: `API_KEY_RATE_PER_MIN`, `KEY_MAX_BODY_BYTES`, `API_KEYS`, `OWNER_ONLY`, `VITE_AI_SUPABASE_PUBLISHABLE_KEY`, and `VITE_AI_SUPABASE_URL`.
- The `miniai` project has 43 environment-variable entries, including server-side provider keys such as `POLARGRID_API_KEY`, `HCN_SEC_API_KEY`, `E2B_API_KEY`/ `E2B_API_KEYS`, plus `VITE_GOOGLE_CLIENT_ID` and other integrations. These keys are not present in the feature project’s visible environment list.
- Consequently, API routes in the feature project that rely on these providers are likely to return configuration errors or fallbacks. The homepage itself returns HTTP 200, but that does not prove chat, agent, auth, or site-generation features work.
- Do not copy all production secrets into the feature project automatically. First decide which integrations are intended in preview, then provision only the necessary keys as encrypted environment variables with the narrowest targets.

### P2 — Build passes with frontend bundle warnings
- The deployment build completed successfully and transformed 2,431 modules.
- Vite emitted a roughly 1.47 MB main JavaScript chunk and warnings that `stableHordeService.ts` and `credits.ts` are both statically and dynamically imported. These are not build failures, but point to an opportunity for deliberate code-splitting and bundle-size reduction.

## Safe next sequence

1. Confirm the actual production deployment and its source revision.
2. Add integration tests for unauthenticated, invalid-key, owner, and allowed-user requests across `/api/chat`, `/api/mobile-chat`, and `/api/agent`.
3. Decide the intended mobile-chat access policy; then make authorization and rate limits consistent across routes.
4. Fix the root CLI package metadata and test both root install and `mini-agent` standalone install.
5. Run lint, unit tests, build, smoke tests, and only then deploy to a non-production preview.
6. Review Supabase RLS/storage policies independently before any production change.

## Changes made

Documentation only. No runtime code, environment variables, database policies, aliases, or deployments were changed as part of this audit branch.
