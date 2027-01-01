# AI Agent Instructions — ReachPilot

Read this file first, then read `docs/ARCHITECTURE.md`, `README.md`, and `RECOVERY_STATUS.md` before changing anything.

## Mission
Maintain ReachPilot (Sohail Outreach OS) safely. The main frontend is `src/outputs/launchpad.html`. Keep source, documentation, diagrams, and production behavior aligned.

## Source map
- Frontend/UI/state: `src/outputs/launchpad.html` (single-file React 18 + JSX/Babel Standalone + Tailwind CDN app).
- Vercel AI provider proxy: `api/ai-proxy.js`.
- Public job page extraction: `api/job-page.js`.
- Gmail connect/send/follow-up Edge Function: `supabase/functions/reachpilot-gmail/index.ts`.
- Supabase schema/RLS/RPC snapshot: `supabase/RECOVERED_SCHEMA_SNAPSHOT.md`.
- Vercel root rewrite: `vercel.json`.
- Architecture: `docs/ARCHITECTURE.md` and `docs/architecture.svg`.

## Non-negotiable safety rules
1. Never commit API keys, OAuth secrets, Supabase service-role keys, refresh tokens, cron tokens, passwords, user records, or private contact data.
2. Never put Supabase service-role credentials in browser code. Browser uses only the public publishable/anon key with RLS.
3. Preserve Supabase JWT validation for user Gmail actions, Vault-backed refresh-token handling, and cron authorization for scheduled processing.
4. Preserve the AI proxy's HTTPS + hostname + path allowlist. Do not turn it into an unrestricted URL proxy.
5. Preserve public-IP/DNS checks and redirect revalidation in the job-page endpoint. Do not introduce SSRF (server-side request forgery) vulnerabilities.
6. Inspect existing schema and RLS before changing data structures. Do not treat the recovered schema snapshot as a migration.
7. Never run destructive database actions, delete user data, rotate credentials, or change production secrets without explicit authorization and a recovery plan.
8. Do not claim a feature, test, commit, or deployment succeeded unless verified.

## Required workflow for every website change or bug fix
1. Inspect the current implementation and related GitHub files before editing.
2. Identify dependencies and data flow across browser, Vercel, Supabase, Gmail, and providers.
3. Implement the smallest safe change.
4. Run available syntax checks and focused tests. Record tests not run.
5. Update `docs/ARCHITECTURE.md` with behavior, dependencies, data flow, configuration, and a dated change-log entry.
6. Update `docs/architecture.svg` and `src/outputs/job-outreach-flow.svg` if architecture or user flow changed.
7. Update `README.md` and `RECOVERY_STATUS.md` when setup, capabilities, deployment, or verification status changes.
8. Commit source and documentation to the public GitHub repository `Sohail-yt/sohail-outreach-os`.
9. Deploy to Vercel only when authorized access is available and the intended source is verified. Check the deployment reaches READY and smoke-test the live app/routes.
10. Preserve a known-good deployment for rollback until the new deployment passes verification.
11. Report the exact commit, deployment status/URL, checks performed, and known limitations.

## Deployment caution
A GitHub push does not necessarily deploy to Vercel. Inspect Vercel Git integration. If automatic deployment is not configured, use an authorized Vercel deployment workflow. Never state that production was updated based only on a GitHub commit.

## Architecture truths to preserve
- Frontend entry route `/` is rewritten by `vercel.json` to `/outputs/launchpad.html`.
- Frontend uses browser localStorage and also syncs user collections to Supabase when authenticated.
- Supabase Postgres stores JSONB user collections, Gmail connection metadata, and scheduled email jobs.
- AI keys are user-provided in browser settings and forwarded to allowlisted provider endpoints by `/api/ai-proxy`.
- Job-page reader is `/api/job-page`; it only fetches validated public HTML pages.
- Gmail sending and follow-up processing are handled by the `reachpilot-gmail` Supabase Edge Function.
- Follow-up delay currently implemented is 40 hours.
- Exact active scheduler configuration and all cloud account settings are external and must be verified live.

## Local checks
There is currently no package manifest or conventional build pipeline documented. Do not invent npm scripts. At minimum, inspect changed JavaScript/HTML, run syntax checks appropriate to the available runtime, validate JSON/SVG, and perform a Vercel preview or production smoke test when authorized.
