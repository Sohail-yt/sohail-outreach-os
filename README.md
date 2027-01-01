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
