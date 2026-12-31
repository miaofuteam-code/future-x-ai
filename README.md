# FUTURE X AI 5.0

[Open FUTURE X AI](https://miaofuteam-code.github.io/future-x-ai/) · [Backend status](https://future-x-ai-core.miaofuteam.workers.dev/)

## 5.0 Multi-agent team

- Six selectable specialists: finance, research (no web), business, customer support, risk and execution planning. A run makes one real Workers AI inference per selected specialist (1–3), then one coordinator inference using the actual specialist outputs when all specialists complete. All use GLM-4.7-Flash. Maximum four calls, no automatic retry. Partial results are shown honestly and synthesis stops if a specialist fails.
- API `POST /api/team`: task up to 1,200 characters and 1–3 distinct allowed role IDs. The Team rate limit binding is configured for approximately two team requests per IP per minute per Cloudflare location, not a hard global quota or authentication. If its binding is missing the team endpoint refuses calls.
- Team reports are downloadable as TXT. Suggested tasks are editable and must be explicitly approved to enter the existing local task list. No autonomous execution, bank access, external communication, live web research or persistent server-side team history. Do not submit customer data, credentials or sensitive information.
- Verify: `node --test tests/team.test.mjs` (mocked inference); then open Team Center, select two specialists, use the synthetic finance sample, and confirm two specialist replies plus one coordinator reply. The actual free quota remains shared across all AI calls.

## 4.0 Financial workbench

- Imports ordinary unencrypted .xlsx workbooks (up to 8 MB compressed, 20,000 data rows, 256 columns), CSV and TSV locally with no third-party script or file upload. Excel decompression requires browser support. Select a visible worksheet, header row and debit/credit columns. The optional transaction-ID column enables repeated/missing-ID checks.
- Uses exact integer cents. Single currency, two decimals; flags invalid/missing amounts, negative/zero amounts, both sides populated, duplicate rows or identifiers and excluded totals rows. Monetary formula cells are not included; paste values and reimport. Repeated rows are not silently removed. Results with invalid rows are incomplete, and anomalies require manual review.
- Compares actual amounts against manually entered expected totals; date is a report label, not a filter. Export TXT reports and CSV summaries. Send only the summary to AI after user review (never automatically).
- Daily workflow checklist: stored locally, with no automatic bank access, monitoring, background execution or messaging.
- Built-in synthetic Excel demo tests ZIP decoding, shared strings, sparse cells, subtotal exclusion, and the 0.89 expected credit difference.

## Existing AI

Preserves the original floating blue in-page orb, chat/translation/creative/business modes, image analysis, opt-in local chat history, voice input and speech synthesis (browser dependent). Chat model: `@cf/zai-org/glm-4.7-flash`; vision: `@cf/qwen/qwen3.8-27b`. No OpenAI API calls.

## Deployment

Existing Worker `future-x-ai-core` is built from main using `npx wrangler deploy` and AI binding in wrangler.jsonc. GitHub Pages serves index.html, app.js and workbench.js. Health expects 5.0.0, online, and team.enabled true. Remain on free Cloudflare plan to avoid spending; AI requests consume the shared daily allowance. Local calculations do not consume AI allowance.

## Limits

Not a bank integration, native Android overlay, accounting audit, autonomous agent, cloud-synced ledger or live web search. The Excel parser does not evaluate formulas, support legacy .xls, password-protected sheets, or recognize arbitrary layouts and currencies automatically. The public AI endpoint lacks authenticated access and robust quota abuse prevention; require access controls before commercial release. Keep sensitive info local.

## Android preview

See [Android build instructions](android/README.md) and the [Android Actions workflow](.github/workflows/android.yml). This is an independently installable online WebView preview, not a system-wide overlay or production-signed release.
