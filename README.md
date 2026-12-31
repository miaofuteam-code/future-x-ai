# FUTURE X AI 12.1 Management Insights (web) / 6.0 Commercial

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

## 7.0 Super Intelligence Core

The daily-use web app and existing online Android shell now offer a local knowledge studio: explicit profile and up to 40 notes, keyword retrieval (Chinese and English), editable note records, selected-snippet preview and explicit consent before one AI call. This is keyword retrieval, not vector search or automatic memory injection. The planner creates a local time-budget template or an optional real AI draft; tasks are only added after manual review. The checker counts surface indicators and optionally requests AI critique, never claims verified facts. Local dashboard counts only this device's new workbench activity, not commercial users, revenue or server quotas. No autonomous execution or background calls. Existing backend version 5.0.0, endpoints and free allowance stay unchanged. 6.0 Commercial packages the same tools but keeps all cloud calls gated behind its membership backend; no live payment, paid service or new backend deployment. Do not store secrets or sensitive bank/customer data. `node --test tests/core7.test.mjs tests/team.test.mjs commercial/backend/entitlement.test.mjs` validates pure logic and mocked backend behavior.

## 11.3 Growth Edition
Mobile campaign landing pages for ten promotion platforms, share link/message tools at [Global Command Center](https://miaofuteam-code.github.io/future-x-ai/global-admin.html), and opt-in Cloudflare analytics by clean campaign path. See [Analytics setup and limitations](ANALYTICS.md). No payment or account registration state changes; campaign tags do not prove actual source. The offline Commercial app remains 6.0 and excludes website analytics.

## 11.4 Mobile Edition
Browser-installed web app with home-screen icons, install guidance and a minimal offline fallback (exact-cent difference calculator). No AI inference offline or native store release. See [Mobile setup and limitations](MOBILE.md).

## 11.5 Finance Operations Edition
Two-ledger matching by exact reference and integer-cent amount, local duplicate and missing-ID checks, discrepancy report export. See [Dual ledger reconciliation](FINANCE-DUAL.md).

## 11.6 Excel Pro
Dual-ledger tool accepts ordinary unencrypted XLSX files directly in addition to CSV/TSV, supports selecting visible sheets and header rows, rejects formulas or Excel errors in mapped transaction fields, and exports a two-sheet XLSX report. See [Dual ledger reconciliation](FINANCE-DUAL.md).

## 11.7 Audit Pro
Independent credit and debit comparisons, zero-net offset warning, and same-signed-amount candidates for unmatched valid references. Candidate groups do not alter reconciliation status. Full Excel output includes a Candidates sheet. See [Dual ledger reconciliation](FINANCE-DUAL.md).


## 11.8 Multi-Bank Pro
Up to five independently mapped bank inputs (10,000 combined records), cross-source duplicate exclusion, source locations and per-bank comparable totals. Daily report date and currency are user-supplied labels only; optional in-memory daily summary tracking (90 date/currency groups), CSV export, no scheduled bank retrieval or persistent storage. Excel report adds Bank Sources. See [Dual ledger reconciliation](FINANCE-DUAL.md).

## 11.9 Review Command Center
A bookkeeping review dashboard with explicit priority rules, a configurable absolute-difference threshold, search by reference/source/row/note and exact absolute amount, filters by status/source/priority/review state, three sort modes, pagination, full filtered CSV export, and session-only reversible manual review flags. The full XLSX adds Review Queue and summary counts. Flags do not change reconciliation results. Priority is not fraud detection or proof of loss. See [Dual ledger reconciliation](FINANCE-DUAL.md).

## 12.0 Secure Vault
Opt-in local AES-256-GCM encrypted archives (PBKDF2-HMAC-SHA-256, 600,000 iterations; fresh random salt and IV). Encrypt daily report summaries and up to 30 reusable bank header-mapping templates to a downloadable file or browser ciphertext storage. Recover summaries/templates only with the passphrase; browser storage is not a backup. Full Excel report including review flags can be separately encrypted as a downloadable archive (up to 3 MiB unencrypted XLSX). The plaintext report is not persisted by the new archive feature. No bank credentials, cloud sync, password recovery, scheduled retrieval or enterprise security certification. See [Dual ledger reconciliation](FINANCE-DUAL.md).

## 12.1 Management Insights
Interactive date/currency-filtered daily summary dashboard, exact-cent signed and absolute totals, latest versus previous recorded date, peak difference, offset warning days, five trend metrics, filtered CSV and two-sheet management XLSX. Only recorded daily summaries are used, one currency at a time; no inference for missing dates or automatic exchange rate conversion. Isolated simulated preview, never exported or saved. Existing 12.0 vault format is unchanged.

## 12.2 Services & account
[Check the services](https://miaofuteam-code.github.io/future-x-ai/global.html#account) on mobile in English, Traditional Chinese or Simplified Chinese. This panel reads the AI status and account schema separately. It never runs inference. Workspace access stays available to guests. Account inputs stay hidden and disabled unless the account Worker reports database, ready and registrationEnabled all true. The production configuration keeps accounts closed.

The account Worker source now batches the account, session and activity writes. A Pages release does not deploy the Worker. Run the [separate account checks](commercial/global-account/DEPLOY.md) before any launch decision. The commercial Android package and AI backend are unchanged.
