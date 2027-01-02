/* FUTURE X AI: opt-in, public website analytics only. No AI prompts or files are sent. */
(function () {
  "use strict";
  const id = "fx-analytics-consent";
  const status = document.getElementById("fxAnalyticsStatus");
  const allow = document.getElementById("fxAnalyticsAllow");
  const deny = document.getElementById("fxAnalyticsDeny");
  if (!status || !allow || !deny) return;
  const zh = document.documentElement.lang.toLowerCase().startsWith("zh");
  const say = (en, cn) => { status.textContent = zh ? cn : en; };
  const tok = typeof window.FX_WEB_ANALYTICS_TOKEN === "string" ? window.FX_WEB_ANALYTICS_TOKEN.trim() : "";
  const eligible = location.origin === "https://miaofuteam-code.github.io"
    && ["/future-x-ai/", "/future-x-ai/index.html", "/future-x-ai/global.html", "/future-x-ai/campaign/tiktok.html", "/future-x-ai/campaign/facebook.html", "/future-x-ai/campaign/instagram.html", "/future-x-ai/campaign/youtube.html", "/future-x-ai/campaign/reddit.html", "/future-x-ai/campaign/product-hunt.html", "/future-x-ai/campaign/linkedin.html", "/future-x-ai/campaign/telegram.html", "/future-x-ai/campaign/xiaohongshu.html", "/future-x-ai/campaign/x.html", "/future-x-ai/growth/en.html", "/future-x-ai/growth/zh-hans.html", "/future-x-ai/growth/zh-hant.html", "/future-x-ai/growth/ms.html", "/future-x-ai/growth/th.html", "/future-x-ai/growth/id.html", "/future-x-ai/growth/ja.html", "/future-x-ai/growth/ko.html", "/future-x-ai/growth/es.html", "/future-x-ai/growth/ar.html", "/future-x-ai/campaign/launch-tiktok.html", "/future-x-ai/campaign/launch-facebook.html", "/future-x-ai/campaign/launch-instagram.html", "/future-x-ai/campaign/launch-youtube.html", "/future-x-ai/campaign/launch-reddit.html", "/future-x-ai/campaign/launch-product-hunt.html", "/future-x-ai/campaign/launch-linkedin.html", "/future-x-ai/campaign/launch-telegram.html", "/future-x-ai/campaign/launch-xiaohongshu.html", "/future-x-ai/campaign/launch-x.html"].includes(location.pathname);
  // Don't emit analytics on URLs that may contain invite codes, query values or fragments.
  const clean = !location.search && !location.hash;
  const privacySignal = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
  let refSafe = true;
  try { if (document.referrer) { const r = new URL(document.referrer); refSafe = !r.search && !r.hash; } } catch { refSafe = false; }
  let preference = "";
  try { preference = localStorage.getItem(id) || ""; } catch {}
  let inserted = false;
  function store(value) {
    preference = value;
    try { localStorage.setItem(id, value); } catch {}
  }
  function render() {
    allow.disabled = deny.disabled = false;
    if (!eligible || !/^[a-f0-9]{32}$/i.test(tok)) {
      allow.disabled = deny.disabled = true;
      say("Website analytics is not configured; no beacon is loaded.", "網站統計尚未啟用，未載入統計程式。"); return;
    }
    if (privacySignal || !clean || !refSafe) {
      allow.disabled = true;
      say("Analytics is paused for this page or privacy setting.", "此頁面或私隱設定已暫停統計。"); return;
    }
    if (preference !== "yes") {
      say("Optional website analytics: off. Choose Allow to help us measure visits.", "選用網站統計：關閉。允許後可協助我們統計訪問。"); return;
    }
    if (inserted) return;
    const s = document.createElement("script");
    s.type = "module";
    s.defer = true;
    s.src = "https://static.cloudflareinsights.com/beacon.min.js";
    s.dataset.cfBeacon = JSON.stringify({token: tok});
    s.onerror = () => say("Analytics could not load; the workspace still works.", "統計載入失敗，不影響其他功能。");
    inserted = true;
    document.body.appendChild(s);
    say("Analytics allowed for this browser (not confirmation of data receipt).", "此瀏覽器已允許統計（不代表數據已成功送達）。");
  }
  allow.onclick = () => { store("yes"); render(); };
  deny.onclick = () => {
    store("no");
    if (inserted) { location.reload(); return; }
    render();
  };
  render();
})();
