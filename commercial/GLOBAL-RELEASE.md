# FUTURE X AI 11.2 Global Commercial — staged integration
Status: provider adapters only, not deployed or connected to entitlement routes.
Default GLOBAL_BILLING_ENABLED=false. Configure server-side LEMON_STORE_ID, LEMON_PRODUCT_ID, LEMON_VARIANT_ID, GUMROAD_PRODUCT_ID, GUMROAD_SELLER_ID only after merchant approval. Do not commit keys, receipts or customer data.
Before enabling: bind purchases to authenticated accounts in D1 with unique purchase IDs, enforce rate limits and daily AI quotas, revalidate refunds/expiry, verify live versus test purchases, prevent replay and license sharing, and gate all commercial AI routes. Email comparison alone is not authentication. Existing public preview remains public.
Samsung: commercial seller approval, registered app, native IAP SDK, server purchase verification and subscription status, acknowledgement.
Huawei: AppGallery Connect merchant approval, native IAP SDK, server token verification and RSA response signature verification, separate subscription verification.
No paid service, checkout or deployment is enabled by this change. Do not publish commercial binaries until end-to-end sandbox tests and platform review pass.
Official docs:
- https://docs.lemonsqueezy.com/api/license-api
- https://gumroad.com/help/article/76-license-keys
- https://developer.samsung.com/iap/overview.html
- https://developer.huawei.com/consumer/en/doc/HMSCore-References/api-order-verify-purchase-token-0000001050746113/
