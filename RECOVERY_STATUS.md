# Recovery status

- [x] Recovered complete live frontend HTML and verified its closing document tag.
- [x] Recovered outreach workflow SVG and verified its closing tag.
- [x] Recovered Vercel root rewrite configuration.
- [ ] Restore and verify full backend source (`ai-proxy.js`, `job-page.js`).
- [ ] Restore Supabase Edge Function source and required schema/migration files without secrets.
- [ ] Validate local reproducible build and environment-variable documentation.
- [ ] Create and test a preview deployment before any production promotion.

The existing production deployment has not been changed by this recovery operation.

- [x] Recover and commit the active `reachpilot-gmail` Edge Function source (version 5).
- [x] Capture the live ReachPilot table columns, visible RLS policies, and database function definitions without row data or secret values.
- [ ] Recover complete Vercel API source files. Vercel returned truncated source payloads, so no incomplete files were committed.
- [ ] Recover the original SQL migration text. Live schema/function snapshot is stored, but exact migration history is not reconstructed.
- [ ] Validate a clean preview build and end-to-end auth, AI proxy, job-page, and Gmail workflows before production promotion.
