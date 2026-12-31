# FUTURE X AI 3.0

- [Open FUTURE X AI](https://miaofuteam-code.github.io/future-x-ai/)
- [Backend health](https://future-x-ai-core.miaofuteam.workers.dev/)
- Cloudflare Workers AI binding: `AI`. No OpenAI API calls.
- Chat: `@cf/zai-org/glm-4.7-flash`. Image analysis: `@cf/qwen/qwen3.8-27b`.

## Features

The original floating blue orb remains, with a fixed in-page orb shortcut, chat modes for translation, creative writing, business and finance, browser-dependent speech recognition and reading, opt-in browser-local conversation history (12 messages), local task list, and CSV/TSV reconciliation with exact integer-cent arithmetic, expected debit/credit differences and duplicate-row hints. Raw transaction tables are not sent to AI. Image analysis explicitly sends a resized JPEG to Workers AI; do not upload sensitive images. Tasks do not run automatically.

## Deploy and verify

The existing Cloudflare Worker `future-x-ai-core` connects to main. Build command: none. Deploy command: `npx wrangler deploy`. Wrangler reads `wrangler.jsonc`. GitHub Pages serves index.html and app.js.

- Worker health should report 3.0.0 and online.
- Send a real chat prompt and confirm a successful response.
- Finance demo should show a 0.89 credit discrepancy, 0.00 debit discrepancy.
- Vision demo should identify a red circle and blue rectangle (model availability may vary).
- Enable or disable local memory and test task persistence.

Keep the Cloudflare account on the free plan for zero spending. AI inference consumes the daily shared allowance; availability is not unlimited. No automatic paid fallback. Browser speech recognition may use the browser provider's service and is not supported everywhere.

## Limitations

Browser prototype only: no Android system-wide overlay, native Excel workbook import, automatic workflow execution, background notifications, live web search, or cloud-synced memory. The API is publicly callable: its CORS check is not authentication. Add access control and abuse protection before wider launch. Do not use real sensitive customer data in a public prototype.
