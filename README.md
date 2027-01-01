# Sohail Outreach OS

Public recovery snapshot of the currently deployed frontend for Sohail Outreach OS.

## Production

- Live app: https://sohail-outreach-os.vercel.app
- Vercel project: `sohail-outreach-os`

## Repository contents

- `src/outputs/launchpad.html` — recovered single-file frontend from the live production route.
- `src/outputs/job-outreach-flow.svg` — recovered outreach workflow diagram.
- `vercel.json` — root route rewrite to the frontend.

## Recovery and deployment notes

This repository is a source-recovery snapshot, not yet a verified reproducible build. The deployed frontend was recovered from the public production route. Backend API source files and the Supabase Edge Function source have not yet been fully added here. Do not assume this repository alone can reproduce the complete production environment.

Before changing production, inspect and test the recovered frontend and restore the backend source. Keep the current Vercel production deployment available as a rollback point. Never commit API keys, OAuth secrets, service-role keys, refresh tokens, or other credentials.

## Supabase recovery

- `supabase/functions/reachpilot-gmail/index.ts` — exact source recovered from the active Supabase Edge Function (version 5).
- `supabase/RECOVERED_SCHEMA_SNAPSHOT.md` — live schema, RLS policy, and database-function snapshot. This is documentation, not a replayable migration.

The deployed Vercel API source files remain incomplete because the deployment source retrieval endpoint returned truncated content. They are intentionally not reconstructed from guesses. The original production deployment remains the rollback point.

## API routes

- `api/ai-proxy.js` — restored and hardened provider proxy for Gemini, OpenAI, DeepSeek, Cloudflare, Sarvam, and APInex. It enforces HTTPS and provider-specific host/path allowlists.
- `api/job-page.js` — restored public job-page reader with redirect limits, public-host checks, HTML text extraction, and request timeouts.

Both API routes are included in the current production deployment. The job-page route was smoke-tested against `https://example.com`. The AI proxy route was verified to execute; a real Gemini generation still depends on the API key stored in the user's browser and cannot be tested without using that key.
