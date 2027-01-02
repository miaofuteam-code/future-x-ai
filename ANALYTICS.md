# FUTURE X AI — Global website analytics (free)
## Activate (one-time)
1. Log in to the existing Cloudflare account: https://dash.cloudflare.com/.
2. Open Web Analytics, choose Add a site, and enter hostname `miaofuteam-code.github.io` (GitHub Pages is not proxied through Cloudflare).
3. Manage the site and copy the **public Web Analytics site token** from the provided beacon snippet. Never use a Cloudflare API token, password, or global account administrator token.
4. For initial setup or later rotation, edit only the token string in `analytics-config.js` with the 32-character hex site token. Commit to main and wait for the GitHub Pages deployment.
5. Open https://miaofuteam-code.github.io/future-x-ai/global.html or the workspace at /future-x-ai/. Choose Allow analytics, use it normally and then leave the page. Check Cloudflare Web Analytics after data processing; filter by the /future-x-ai/ path so other projects on the same hostname are excluded. 
6. Visit https://miaofuteam-code.github.io/future-x-ai/global-admin.html and use its Website Traffic link. Actual traffic reports require authenticated Cloudflare account access. The existing account statistics still require the existing administrator token and account backend.
## Limits
- Web Analytics is a free Cloudflare service. Do not activate any paid plan or paid add-on.
- Collection is optional and off by default; Global Privacy Control / Do Not Track and URLs or referrers with query strings or fragments prevent loading. No analytics on the administrator page, offline Android assets, or any other origin.
- Uses Cloudflare's official performance beacon only. No custom collection of chat content, account credentials, spreadsheets, or user identifiers. Declining reloads the page if the beacon was already active. Data already received is not undone.
- Visits are not exact unique people, live concurrent users, AI inference counts, downloads, or payments. No historic website traffic is reconstructed. Data may be delayed or blocked by browser settings and excludes non-consenting users.
- No change to AI backend, global accounts, membership/payment systems or Android build.

## 11.3 Growth Edition
The global command center offers ten clean campaign landing-page URLs and copyable messages in Traditional Chinese, English and Bahasa Melayu. Select a platform, copy the URL or message and post it manually. In Cloudflare Web Analytics, filter by path `/future-x-ai/campaign/<platform>.html`. This identifies which campaign link was visited, not the verified referring app, and excludes people who decline analytics. The campaign page always offers access to the workspace without a sign-in or analytics consent. No posts are sent, no paid ads are purchased, and no analytics records are invented.
Official setup: https://developers.cloudflare.com/web-analytics/get-started/

## Global Growth 2.0
Open `/future-x-ai/campaign/index.html` for shareable source-specific URLs. All ten original paths remain stable and noindex. The ten static language pages under `growth/` use self-canonical URLs, reciprocal hreflang and a sitemap. For channel reporting filter the same campaign paths as before. The localized pages have separate path counts, not conversion or cross-page attribution. Analytics requires consent, configured token, no query/fragment and no privacy signal; the dashboard is not verified by this code. Use clean campaign URLs, not UTM query parameters, because the existing privacy gate rejects any query. Submit `/future-x-ai/sitemap.xml` using an authorized search console property; this repository cannot control the host root robots.txt. No fees, ad integrations, new tracking vendor or social posting.

## Global Growth 2.1
Use `growth/report.html` for operator-entered page views by channel and date range. Blank means unknown; zero means explicitly entered zero. Totals and shares cover only entered channels, not unique visitors. The report is local-only, requires no credentials, supports saving/clearing one browser snapshot and CSV export. No real-time API connection or inferred figures. Use `growth/seo.html` for Search Console URL-prefix ownership verification and sitemap submission; obtain the exact verification file from the signed-in Google account, no placeholder verification. `growth/luna.html` provides an original fictional ambassador media kit and manual social copy. No paid integrations or posts.
