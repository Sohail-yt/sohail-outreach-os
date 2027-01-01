# ReachPilot architecture and change log

## Documentation policy

For every future feature addition, bug fix, configuration change, or production repair, update this repository in the same work session:
1. Commit the corresponding source code and tests (where applicable).
2. Append an entry to this document describing the change, reason, affected components, data flow, configuration, and verification.
3. Update the architecture diagram at `docs/architecture.svg` and the feature flow diagram at `src/outputs/job-outreach-flow.svg` whenever the change affects architecture or user flow.
4. Update `RECOVERY_STATUS.md` and `README.md` when deployment, setup, or system capabilities change.
5. Verify the committed files and production deployment before reporting completion.

Never commit API keys, OAuth secrets, Supabase service-role keys, refresh tokens, cron tokens, or other credentials. Document secret *names* and setup requirements only.

## Current architecture

### Browser application
- Production entry point: `/`, serving the single-file application at `src/outputs/launchpad.html`.
- The frontend manages the user interface, provider configuration entered by the user, job/application/contact workflows, and calls backend endpoints.
- Provider keys are supplied client-side by the user; do not place their values in source control.

### Vercel API
- `/api/ai-proxy` -> `api/ai-proxy.js`: HTTPS provider proxy. It restricts provider hostnames and supported endpoint paths, forwards selected headers/body, uses a request timeout, and returns upstream status/body.
- `/api/job-page` -> `api/job-page.js`: public job-page reader. It validates public destinations, revalidates redirects, extracts readable HTML text, and enforces timeouts and response-type checks.
- The current recovery deployment is an API-based Vercel deployment. The API source files are stored in the repository root under `api/`.

### Supabase
- Project: ReachPilot, ref `gtvbcxhhtqsikxynkkji`, region `ap-south-1`.
- `reachpilot_collections`: per-user JSONB collections for applications, contacts, deleted records, and provider settings.
- `reachpilot_gmail_connections`: Gmail connection metadata; refresh token is held through a Vault-backed reference, not documented here.
- `reachpilot_scheduled_emails`: queued initial and follow-up messages.
- Edge Function `reachpilot-gmail`: validates user JWTs for user actions, accesses Gmail, stores token references through database RPCs, and processes due follow-ups using a separate cron authorization check.
- Detailed schema/function inventory: `supabase/RECOVERED_SCHEMA_SNAPSHOT.md`.
- Deployed Edge Function source: `supabase/functions/reachpilot-gmail/index.ts`.

## Key flows

### AI generation
1. User selects a configured provider/model in the browser.
2. Frontend builds a provider request and sends it to `/api/ai-proxy?url=...`.
3. Vercel API validates the exact HTTPS host and allowed path.
4. Proxy forwards the request and returns the upstream provider response.
5. Frontend renders the result or surfaces the provider error.

### Job page import
1. User supplies a public job posting URL.
2. Frontend calls `/api/job-page?url=...`.
3. API validates URL, DNS resolution and public address safety.
4. Redirect destinations are revalidated.
5. HTML is fetched and converted to bounded readable text.
6. Frontend uses the extracted job content in the application workflow.

### Gmail outreach
1. User connects Gmail through the ReachPilot Edge Function.
2. Function validates the user's Supabase JWT and stores refresh-token material through the Vault-backed RPC.
3. User initiates an email send.
4. Function sends via Gmail API and updates the contact collection.
5. Initial send can schedule a follow-up; scheduled processing claims due jobs and sends them using the cron authorization check.

### Data persistence
1. Authenticated frontend reads/writes the user's collections.
2. Supabase RLS protects per-user rows.
3. Gmail connection and scheduled-message records are handled by the Edge Function/RPC layer.
4. Secret values are excluded from repository documentation and commits.

## Deployment and rollback
- Vercel project: `sohail-outreach-os`.
- Production domain: https://sohail-outreach-os.vercel.app
- Public source repository: https://github.com/Sohail-yt/sohail-outreach-os
- Deploy from verified repository state; inspect deployment file inventory and test critical routes after each production release.
- Keep the prior READY deployment available as rollback candidate until the new release passes smoke tests.

## Verification checklist for every change
- Confirm the source change is committed to GitHub.
- Confirm architecture/flow docs and SVG diagrams match the implementation.
- Check no credentials or personal data entered the diff.
- Run syntax/build checks where available.
- Smoke-test changed routes and the homepage.
- Check deployment state is READY before announcing success.
- Record anything not tested as pending rather than claiming it works.

## Change log

### 2027-01-01 — Restore API routes and document production flow
- Restored `api/ai-proxy.js` with provider-specific HTTPS host/path allowlists.
- Restored `api/job-page.js` with public URL validation, redirect revalidation, HTML extraction and timeouts.
- Deployed both API functions with the frontend and favicon.
- Verified the production homepage returned HTTP 200, both API lambdas were present, and job-page extraction succeeded against a public test page.
- A real Gemini generation remains unverified because the browser-held provider key was not accessed.
