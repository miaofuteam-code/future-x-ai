# Global account service

This directory is for the separate future-x-global-account Worker. Keep GLOBAL_ACCOUNTS_ENABLED false in production. The AI Worker and commercial membership service have separate deployments. The production D1 binding is already specified. Do not create a second production database or reuse production records in tests.

## 12.2 acceptance checks

- From the repository root with Node 24, run `node --test tests/account.test.mjs`. The test imports the Worker and real schema, emulates the D1 binding using temporary in-memory SQLite, and injects an isolated rate limiter. No Cloudflare credentials or network requests are required.
- The mobile test uses mocked HTTP responses. Run `node tests/account-ui.cjs` with Playwright Chromium and a local web server at http://127.0.0.1:8877. Check both availability states and a network error. Account requests must remain disabled on ambiguous responses.
- Pages and the account Worker are deployed independently. Before any public activation, use an isolated test Worker, separate D1 with schema.sql and test-only rate limiter. Set the administrator token using Cloudflare secret storage. Never put it in Git, logs or chat. Verify the signed-in administrator diagnostic on the target runtime, including the 600,000-iteration password hash, while registration is disabled. Local results cannot establish Workers runtime compatibility.
- In the isolated test environment only, verify registration, duplicate registration, rate limiting, login, referrals, session expiry, logout, unauthorized access, daily counts and failed-write rollback. Verify real D1 behavior and resource limits. If the free runtime is insufficient, keep the service closed. Do not lower hashing cost or upgrade the plan.
- Obtain owner approval and finish recovery, abuse prevention, deletion, retention and privacy reviews before enabling public access. A positive health check reports table availability and configuration only. It does not certify security or grant paid access.
