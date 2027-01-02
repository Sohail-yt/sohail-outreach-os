# Recovery and verification status

## Repository and documentation
- [x] Main frontend source recovered and committed at `src/outputs/launchpad.html`.
- [x] Vercel root rewrite committed at `vercel.json`.
- [x] Favicon committed at `favicon.svg`.
- [x] Vercel API route source committed at `api/ai-proxy.js` and `api/job-page.js`.
- [x] Active `reachpilot-gmail` Edge Function source committed at `supabase/functions/reachpilot-gmail/index.ts`.
- [x] Live Supabase schema/RLS/RPC snapshot committed at `supabase/RECOVERED_SCHEMA_SNAPSHOT.md`.
- [x] AI agent operating instructions added at `AGENTS.md`.
- [x] A–Z architecture, data flow, dependencies, secret inventory, deployment/rollback process, and known gaps documented at `docs/ARCHITECTURE.md`.
- [x] Architecture SVG updated at `docs/architecture.svg`.
- [x] README updated as the AI/repository entry point.

## Production checks recorded
- [x] Production homepage returned HTTP 200 in the previous verified deployment.
- [x] Both Vercel API lambdas were present in the previous verified deployment.
- [x] `/api/job-page` smoke-tested against a public test page.
- [x] `/api/ai-proxy` route execution verified with an expected validation response.
- [ ] Successful live AI generation not yet verified for every provider.
- [x] Added client-side retries for transient AI provider HTTP 429/500/502/503/504 responses (three attempts with backoff) and clearer final error messaging. Live generation with the user's own key remains to be verified after deployment.
- [x] Removed the fixed one-second delay after successful resume generation; the app now switches to the applications view as soon as generation and saves complete. Total provider response time is still variable.
- [x] Improved outreach prompt quality, removed unverified email-prefix name guessing, and shortened the Contacts role heading.
- [x] Verified Supabase cron job 1 is active every minute and recent executions succeeded; follow-up sending remains conditional on valid Gmail OAuth and eligible queued contacts.
- [ ] End-to-end Gmail OAuth, real send, and scheduled follow-up not fully verified in this documentation update.
- [ ] Exact live Supabase cron/scheduler configuration must be inspected with authorized dashboard access.
- [ ] Exact Vercel Git integration and environment-variable configuration must be inspected live.
- [ ] Clean reproducible build/CI pipeline not present; frontend currently uses CDN-loaded libraries and a single HTML file.

## Important distinction
The repository is substantially documented for AI handoff, but it is not a full cloud-account export. Secrets, provider accounts, OAuth configuration, Supabase Vault contents, active cron configuration, Vercel project settings, and user data are intentionally not committed. A future AI must obtain separate authorized access and verify those settings rather than infer them.

- [x] Added editable, saveable follow-up subject/body and a five-minute demo schedule in both frontend and Gmail Edge Function.
- [x] Confirmed Supabase organization plan is Free; one-minute polling estimates 43,200 invocations per 30-day month against 500,000 included monthly invocations, before other functions.

- [x] Removed visible Cloud synced badge only; underlying Supabase persistence remains enabled.
- [x] Added editable outreach subject/body modal and removed Gmail compose shortcut and manual I sent it action.
- [x] Added RESUME heading above the name in printable resume output.

- [x] Fixed unmatched JSX closing element in Contacts Outreach cell that caused a blank screen; verified source structure and deployed hotfix.

- [x] Added dedicated Resume column with PDF action.
- [x] Improved contact-name parsing for plain-text and Apollo-linked names.
- [x] Added AI-generated recipient-specific cold outreach draft flow with evidence and truthfulness constraints.
- [x] Restored Open in Gmail while retaining Send with Gmail.

- [x] Expanded follow-up queue to four sequence-numbered messages per contact.
- [x] Added four-draft editor and demo/standard interval selector.
- [x] Updated scheduler to run every 30 seconds and track sent count/completion.
- [x] Added automatic UI refresh for follow-up progress.


- [x] Recipient parsing updated to separate pasted names, multi-part titles, and email domains.
- [x] Outreach AI and interview research now fall back across configured providers with live research support.
- [x] Contacts Outreach actions standardized to View / edit draft, Open in Gmail, and Send from Gmail.
- [x] Gmail follow-up queue stores original thread ID and RFC reply headers; worker sends follow-ups as replies in the original thread.
- [x] Supabase migration applied for Gmail thread metadata columns.
- [x] Gmail Edge Function version 14 deployed and active.
- [x] Vercel production deployment READY; production launchpad returned HTTP 200.
- [ ] User must reconnect Google once to consent to the expanded Gmail metadata scope. A real end-to-end reply test is still required after consent; previously sent contacts without stored thread metadata cannot be retroactively guaranteed to thread.


## AI provider recovery — 2027-01-02
- [x] Recovered the canonical frontend and API proxy source from `Sohail-yt/sohail-outreach-os` on `main`.
- [x] Added Groq and OpenRouter provider selection, key status, and structured generation/task routing in the frontend.
- [x] Added exact Groq and OpenRouter HTTPS host/path allowlist entries to `api/ai-proxy.js`.
- [x] Updated architecture and README provider documentation.
- [ ] Production deployment and live-route smoke tests pending.
- [ ] Successful AI calls with the user's own Groq/OpenRouter keys pending.


## Groq model retirement fix — 2027-01-02
- Replaced all three Groq model references with Groq's recommended `openai/gpt-oss-120b` production model.
- Updated application generation, provider JSON, and research/task routing paths.
- Gemini HTTP 429 is a separate quota/rate-limit issue and is not fixed by this model update.
