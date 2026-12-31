# Google Play release gate – 2027-01-01 (Malaysia personal developer)
Staging branch only. Never deploy the commercial worker, merge main, upload an AAB to Play, charge, register a paid account or publish without owner approval.

## Audit of main ca6d82eb
- CI run 53019611749: offline tests and Android build successful; unsigned release bundle and debug preview artifact 18353075057 produced. Smoke failed: emulator installed and started the preview but Pixel Launcher ANR dialog hid UI. This is not a successful UI test.
- package com.miaofuteam.futurexai, target API36, versionCode 60001, Billing 8.3.0. Check highest used Play version code before signing. Existing upload key only; never expose secrets.
- Local app includes orb/chat/team/workbench; dual ledger was excluded from old commercial bundle. Staging adds it and native document export; verify native CSV/XLSX/vault I/O and navigation. Web-only analytics/PWA are purposely excluded. Web-only global account, admin, campaign pages and browser search must not be represented as verified native features.
- Commercial backend validates exact product futurex_pro_monthly / monthly / package, account hash, expiry and acknowledgment, and reserves quota. Billing is disabled by default. Real purchase, renewal, cancellation, pending, restore, grace, refund/revocation and test-purchase handling have not been verified. Require license-test track; never use live payment for testing.
- Existing public AI endpoint is separate; paid access cannot be guaranteed if unrestricted free endpoint remains. Review rate limits and cost exposure; do not change live site without approval.

## Blockers before production
- Personal Play Console signup and identity/device verification; owner approval of USD 25 fee and payment profile; country Malaysia. Configure merchant account and bank privately.
- Confirm developer support email, public legal name and required disclosures; finalize retention/deletion policy with actual Cloudflare configuration, privacy notice and Data safety form. Publish policy as globally accessible HTML and link within app. Current draft is not production policy.
- Implement authenticated server account deletion (including associated usage and encrypted tokens, retention exceptions, subscription cancellation instructions, prevent unintended re-creation), in-app and web request path; test recovery and data removal. Existing global web account system is separate.
- Implement in-app AI-generated-content reporting/flagging, moderation and support handling, policy safeguards; test abusive prompt responses. Review financial-feature declarations and user data use.
- Separate Cloudflare D1 and Worker on free plan where available; secrets and Google service account permission via private consoles. Use test purchases only; verify RTDN/refund lifecycle and global cost caps. Do not enable real charges yet.
- Generate app upload key privately or use existing key; back up securely; sign AAB using staging build after checks, verify signing certificate and bundle. Do not sign with insecure debug key.
- Store listing: app name FUTURE X AI, draft short description "AI workspace for chat, planning and local financial reconciliation." Screenshots from real device; 512x512 icon, feature graphic; verify ratings, target audience, access instructions and ads declarations.
- Internal test, then 12 real testers continuously opted in for at least 14 days for new personal accounts. Collect feedback and test offline/reconnect, chat/team, local vault, native export, purchase/restore/deletion/report flows; apply for production access only after review. Owner explicitly approves actual production release.

Official references:
- https://support.google.com/googleplay/android-developer/answer/14151465
- https://support.google.com/googleplay/android-developer/answer/13327111
- https://support.google.com/googleplay/android-developer/answer/9859455
- https://developer.android.com/google/play/billing/deprecation-faq

## Phase 2 update (staging)
Account deletion, user-confirmed report submission, admin report review, on-device key encryption, test-purchase isolation, and proposed retention cleanup have been implemented in the preparation branch. See PHASE2-DEPLOY-GATE.md. Actual D1 deployment, public deletion page, verified privacy policy, moderation and Play payments remain blockers; no main merge or publish.
