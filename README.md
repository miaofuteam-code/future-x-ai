# FUTURE X AI

FUTURE X - Your AI Business Platform

## Phase 1: AI Orb

- Web interface: [FUTURE X AI](https://miaofuteam-code.github.io/future-x-ai/)
- Backend: [Worker health endpoint](https://future-x-ai-core.miaofuteam.workers.dev/)
- AI engine: Cloudflare Workers AI (`@cf/zai-org/glm-4.7-flash`), via the `AI` binding. No OpenAI API key is needed by this code.

## Deployment

The existing Cloudflare Worker `future-x-ai-core` connects to the `main` branch of this repository. Build command: none. Deploy command: `npx wrangler deploy`. Root directory: repository root. Wrangler reads `wrangler.jsonc` and deploys `backend/worker.js`.

Keep the Cloudflare account on its free plan if zero spending is required. Requests consume the Workers AI daily allowance; errors must not be treated as successful AI replies.

## Verification

1. Check that the latest production build succeeds.
2. Open the Worker health endpoint. Expect `version: 2.0.0`, `status: online`, and `engine: Cloudflare Workers AI`.
3. Open the web interface, tap the blue orb, and send a short test prompt. A genuine AI response and the connected status confirm end-to-end operation.

This is a browser-based prototype, not an Android system-wide overlay. The other modules are placeholders. The public chat endpoint has input limits and an origin check, but this is not authentication; add access controls and abuse protection before commercial launch.
