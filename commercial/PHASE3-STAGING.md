# FUTURE X Phase 3 — independent staging, no charges
The existing production Worker and public website are not changed. This is a DEBUG-only APK (different package and endpoint). Do not upload it to Play. The release AAB remains unsigned and uses the original commercial URL. No Google Play purchase or real subscription is enabled in staging.

## Owner-only deployment gate
Cloudflare dashboard login is required. Confirm that Workers and D1 are on Free plans; do not upgrade a plan, add a payment method, or enable real AI. The test Worker URL is expected to be https://future-x-ai-commercial-test.miaofuteam.workers.dev; confirm the account subdomain before testing. Do not reuse the production D1 database or production secrets.

On a trusted terminal with Wrangler installed/authenticated (or the equivalent Cloudflare dashboard):
1. Create a **new** D1 database named future-x-members-test: `npx wrangler d1 create future-x-members-test`.
2. In commercial/backend copy wrangler.staging.example.jsonc to a private temporary config named wrangler.staging.local.jsonc. Replace REPLACE_TEST_D1_ID with ONLY the new test database ID. Ensure TEST_AI_ENABLED=false and BILLING_ENABLED=false. No AI binding is provided by default.
3. From commercial/backend, apply both migrations:
   ```
   npx wrangler d1 execute future-x-members-test --remote --file=schema.sql --config wrangler.staging.local.jsonc
   npx wrangler d1 execute future-x-members-test --remote --file=staging-schema.sql --config wrangler.staging.local.jsonc
   ```
   Apply the latest staging-schema.sql again (idempotent) before any updated Worker code; its quota-ledger triggers are required for atomic per-account/global reservations. Do not deploy the updated Worker against an old schema.
4. Deploy the test Worker: `npx wrangler deploy --config wrangler.staging.local.jsonc`. Until secrets are configured it rejects all requests.
5. Generate unique private secrets on a trusted device: 32 random bytes as hex for REPORT_ADMIN_TOKEN, and 32 random bytes as standard base64 for REPORT_ENCRYPTION_KEY. Set them via `npx wrangler secret put SECRET_NAME --config wrangler.staging.local.jsonc`, entering values only at the prompt. Do not send secrets via chat, commit them, use a shared recovery key, or reuse production values.
6. Check root GET: mode=staging, test.enabled=true, test.realAI=false and billing.enabled=false. Open /admin and enter the administrator token privately. In the new Phase 3 test app copy the **test account ID** (hash, not the recovery key) into the admin UI. Set Free, refresh the app, verify chat is denied. Set Test Pro, refresh and test chat: response must explicitly say simulated and not real AI. Test disable, expiration, account deletion and report review on a disposable account. Close the admin page after use.
7. Real inference is intentionally OFF. Only after separate owner confirmation and checking available free Workers AI quota/plan, consider adding the AI binding and switching TEST_AI_ENABLED=true in the independent test config. Hard request allowances are 4 per account and 8 globally per UTC day; these are request-based, not a monetary guarantee. Shared free allowance on the same Cloudflare account may be used by other Workers. Leave disabled when testing is complete.

The admin UI requires a separate private admin bearer token for every API call. Test accounts require enrollment by their hashed ID; a test Pro lasts seven days and cannot verify any Google Play purchase. Report data is encrypted, uses the existing 30-day retention and 90-day deletion tombstone; no production data should be uploaded. The local tools, financial calculations and other production assets are retained. Actual device, D1 remote, Workers runtime and genuine AI verification are separate pending gates.

Membership refresh now queues a new verification when the user changes recovery accounts during an outstanding request and ignores responses from the previous account. Rejected quota reservations do not debit the other test users' allowance; a completed reservation is still charged if downstream inference fails, by design. Test AI remains disabled by default.

Local regression command: `node --test commercial/backend/*.test.mjs tests/team.test.mjs tests/core7.test.mjs tests/finance-*.test.cjs`.

## Private pilot invitations (optional, staging only)
Before deploying a Worker containing the pilot endpoint, apply the additive migration `staging-pilot.sql` to the already isolated test D1 only, after `schema.sql`, `staging-schema.sql` and `staging-quota-v2.sql`. It does not change existing membership or quota rows. Use the existing private staging config:
```
npx wrangler d1 execute future-x-members-test --remote --file=staging-pilot.sql --config wrangler.staging.local.jsonc
```
Do not create or distribute codes without the owner's approval. Visit /admin privately, authenticate, and choose to create one invitation only after confirming an approved tester. Share the code privately once; it expires in 24 hours, cannot be recovered from the server, and can be revoked before use by its separate invitation ID. The Android debug membership page accepts it after the native account is ready. It grants exactly 7 days of test Pro, no purchase or production entitlement. Existing enrolled, disabled or deleted accounts are not overwritten. At most five active invitation slots (unused valid codes or live invited pilots); administrator manual membership controls remain independent. Existing quota is at most 10 requests per account and 20 shared per UTC day, not a monetary guarantee. Never upload bank credentials or genuine financial/personal data.
