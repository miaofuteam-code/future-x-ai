# FUTURE X AI 4.0

[Open FUTURE X AI](https://miaofuteam-code.github.io/future-x-ai/) · [Backend status](https://future-x-ai-core.miaofuteam.workers.dev/)

## 4.0 Financial workbench

- Imports ordinary unencrypted .xlsx workbooks (up to 8 MB compressed, 20,000 data rows, 256 columns), CSV and TSV locally with no third-party script or file upload. Excel decompression requires browser support. Select a visible worksheet, header row and debit/credit columns. The optional transaction-ID column enables repeated/missing-ID checks.
- Uses exact integer cents. Single currency, two decimals; flags invalid/missing amounts, negative/zero amounts, both sides populated, duplicate rows or identifiers and excluded totals rows. Monetary formula cells are not included; paste values and reimport. Repeated rows are not silently removed. Results with invalid rows are incomplete, and anomalies require manual review.
- Compares actual amounts against manually entered expected totals; date is a report label, not a filter. Export TXT reports and CSV summaries. Send only the summary to AI after user review (never automatically).
- Daily workflow checklist: stored locally, with no automatic bank access, monitoring, background execution or messaging.
- Built-in synthetic Excel demo tests ZIP decoding, shared strings, sparse cells, subtotal exclusion, and the 0.89 expected credit difference.

## Existing AI

Preserves the original floating blue in-page orb, chat/translation/creative/business modes, image analysis, opt-in local chat history, voice input and speech synthesis (browser dependent). Chat model: `@cf/zai-org/glm-4.7-flash`; vision: `@cf/qwen/qwen3.8-27b`. No OpenAI API calls.

## Deployment

Existing Worker `future-x-ai-core` is built from main using `npx wrangler deploy` and AI binding in wrangler.jsonc. GitHub Pages serves index.html, app.js and workbench.js. Health expects 4.0.0, online. Remain on free Cloudflare plan to avoid spending; AI requests consume the shared daily allowance. Local calculations do not consume AI allowance.

## Limits

Not a bank integration, native Android overlay, accounting audit, autonomous agent, cloud-synced ledger or live web search. The Excel parser does not evaluate formulas, support legacy .xls, password-protected sheets, or recognize arbitrary layouts and currencies automatically. The public AI endpoint lacks authenticated access and robust quota abuse prevention; require access controls before commercial release. Keep sensitive info local.
