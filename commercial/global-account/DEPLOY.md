# Global account deployment
Do not deploy over future-x-ai-core. Use a separate Worker on the existing free plan; do not upgrade billing.
From this directory, after Cloudflare account authorization:
1. npx wrangler login
2. npx wrangler d1 create future-x-global-accounts
3. Replace the all-zero database_id in wrangler.jsonc with the returned ID. Never commit API tokens.
4. npx wrangler d1 execute future-x-global-accounts --remote --file=schema.sql
5. Generate a random 32-byte hexadecimal admin token locally using a trusted cryptographic generator. Store it securely; npx wrangler secret put ADMIN_TOKEN. Never paste it into chat or GitHub.
6. npx wrangler deploy (GLOBAL_ACCOUNTS_ENABLED remains false).
7. Verify disabled endpoint returns 503 with allowed Origin. Test PBKDF2 600000 iterations against Worker runtime limits, D1 schema, rate limiting, registration, duplicate registration, login, expiry, logout, referral, admin denial and stats in a separate test environment. If free runtime cannot support secure password hashing, stop; do not weaken hashing or upgrade billing without approval.
8. Only after tests and operator approval enable accounts, set exact HTTPS Worker URL in global.html and global-admin.html, then verify Pages deployment. Add account recovery, abuse prevention, retention/deletion and privacy review before public launch.
No paid checkout, analytics tracking, or AI entitlement integration is enabled. Origin restriction is not authentication. Existing public AI endpoint is unaffected.
