# ReachPilot / Sohail Outreach OS

AI-assisted job application and outreach workspace.

**Production:** https://sohail-outreach-os.vercel.app  
**Repository:** https://github.com/Sohail-yt/sohail-outreach-os

## Start here (especially for AI coding agents)

1. Read [AGENTS.md](./AGENTS.md) for mandatory coding, security, documentation, and deployment rules.
2. Read [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for the A–Z system map, data flows, dependencies, services, secrets inventory, and known gaps.
3. Read [RECOVERY_STATUS.md](./RECOVERY_STATUS.md) for current recovery and verification status.
4. Inspect the actual implementation before editing. Documentation is an orientation guide; code and live service state are authoritative.

## Where the code lives

| Path | Responsibility |
|---|---|
| `src/outputs/launchpad.html` | Main single-file React frontend and application logic |
| `api/ai-proxy.js` | Allowlisted AI provider proxy |
| `api/job-page.js` | Safe public job page HTML reader |
| `supabase/functions/reachpilot-gmail/index.ts` | Gmail connect/send/scheduled follow-up Edge Function |
| `supabase/RECOVERED_SCHEMA_SNAPSHOT.md` | Observed database schema, RLS policies, and RPC definitions |
| `vercel.json` | Root route rewrite |
| `docs/ARCHITECTURE.md` | Detailed architecture and change history |
| `docs/architecture.svg` | System architecture diagram |
| `src/outputs/job-outreach-flow.svg` | User workflow diagram |

## Technology

- Frontend: React 18 UMD, ReactDOM 18, Babel Standalone, Tailwind CSS CDN, Supabase JS v2, plain JavaScript/JSX/CSS.
- Hosting/API: Vercel frontend hosting and Node.js serverless functions.
- Database/auth: Supabase PostgreSQL, Supabase Auth, Row Level Security, Vault-backed RPCs.
- Email: Google OAuth and Gmail API through a Supabase Edge Function.
- AI: user-configured Gemini, OpenAI, DeepSeek, Cloudflare, Sarvam, APInex, Groq, and OpenRouter endpoints, subject to provider-specific feature support. Groq uses `llama-3.3-70b-versatile`; OpenRouter uses `meta-llama/llama-3.3-70b-instruct:free`.
- Browser persistence: localStorage plus authenticated Supabase collection sync.
- AI provider resilience: transient 429/500/502/503/504 responses are retried up to three attempts with backoff.
- Generation UX: after AI output and saves finish, the app switches to the applications view immediately without an artificial one-second pause; remote AI latency is provider-dependent.
- Outreach: concise 80–110 word drafts require a job-description-grounded challenge and verified candidate capability; contact names are not guessed from email aliases. The active Supabase cron checks due five-minute demo follow-ups every minute (live status verified 2027-01-01).

## Deployment

The production app is hosted on Vercel. A GitHub push only deploys automatically if the Vercel project has Git integration configured; verify that setting before relying on it. Otherwise deploy through an authorized Vercel workflow. Never claim production is updated until the deployment is READY and the live routes have been smoke-tested.

## Security

Never commit API keys, OAuth secrets, Supabase service-role keys, refresh tokens, cron tokens, passwords, or user/contact data. Browser provider keys are stored in localStorage and are not a secure vault. Preserve RLS, Gmail JWT validation, Vault token handling, AI endpoint allowlists, and public URL/DNS validation.

## Important limitations

This repo includes source and documentation, but not cloud credentials or every live dashboard setting. The Supabase schema file is a read-only snapshot, not a replayable migration. Verify live Supabase policies, Edge Function secrets, cron/scheduler configuration, Vercel environment variables, domains, and Git integration with authorized access. See [the full architecture and known gaps](./docs/ARCHITECTURE.md#known-gaps-and-constraints).


## Follow-up demo

- Each contact has a **View / edit draft** action for the follow-up subject and body.
- Saving persists the edited draft and updates an already-pending scheduled email. Leaving it untouched uses the default draft.
- The current demo schedules follow-ups five minutes after the initial message is sent. A contact reply or status change cancels the pending follow-up.
- The scheduler checks every minute, so a due message is normally sent within about one minute after its five-minute due time.
- The Supabase organization is on Free. At one invocation per minute, this worker uses approximately 43,200 Edge Function invocations per 30-day month, versus the documented 500,000 monthly Free quota. Actual usage also includes other function calls and database compute is separate.


## Contact outreach editor

The Contacts Outreach column now provides **View / edit draft** for the initial email subject and body. Save writes the edited values to the contact record, and **Send with Gmail** sends those saved values. The external Gmail compose shortcut and manual **I sent it** action are removed. The visible Cloud synced badge is removed without disabling Supabase persistence. Printable resumes now show a RESUME heading above the candidate name.


### Production hotfix

Fixed an invalid JSX closing-tag sequence in the Contacts Outreach cell. The previous UI cleanup left an unmatched closing `div`, which caused the Babel script to fail and rendered a blank page. The unused copy-draft control was removed with the malformed wrapper; the in-app editor and Gmail send control remain.


### Resume and personalized contact outreach

Applications show a dedicated **Resume** column with a **PDF** action. Contact outreach drafts are generated on opening the editor using recipient name/title, company, target role, and the saved job description, with company research requested from the configured AI provider. The prompt constrains claims to supplied candidate facts and evidence, keeps messages short, and differentiates founders from other recipients. Contacts also expose **Open in Gmail** and **Send with Gmail** actions.


### Four follow-ups

Each initial email schedules four independent follow-up messages. Demo mode spaces them 5 minutes apart. Standard mode spaces them 40 hours apart. Open **View / edit 4 drafts** in Contacts to edit all four messages and choose the interval. ReachPilot refreshes follow-up progress automatically.


### AI provider update — 2027-01-02

- Added Groq and OpenRouter to AI API Settings.
- Added structured generation and research/job task routing through the existing provider proxy.
- Extended the Vercel proxy allowlist to only the exact Groq and OpenRouter chat-completions endpoints.
- Provider keys remain user-supplied and stored in browser localStorage; do not treat this as encrypted secret storage.
- Live generation with the user's keys must be verified after deployment.

### Reliable outreach update
- Context-aware recipient parsing separates names and multi-part roles from email domains.
- AI outreach and company research use configured research-capable providers with fallback after failures.
- Outreach actions are View / edit draft, Open in Gmail, and Send from Gmail.
- Follow-ups use Gmail thread IDs and reply headers to stay in the original conversation. Reconnect Gmail once to approve the requested metadata permission.
