from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent
dst=root/'commercial/android/app/src/main/assets'
dst.mkdir(parents=True,exist_ok=True)
html=(root/'index.html').read_text()
# Website-only analytics must not appear in the packaged offline WebView.
html=re.sub(r'<!-- FX_WEB_ANALYTICS_START -->.*?<!-- FX_WEB_ANALYTICS_END -->', '', html, flags=re.S)
assert 'analytics-config.js' not in html and './analytics.js' not in html
# Website-only PWA metadata, service-worker registration and install controls are excluded from the offline native commercial bundle.
html=re.sub(r'<!-- FX_PWA_HEAD_START -->.*?<!-- FX_PWA_HEAD_END -->', '', html, flags=re.S)
html=re.sub(r'<!-- FX_PWA_PANEL_START -->.*?<!-- FX_PWA_PANEL_END -->', '', html, flags=re.S)
assert 'pwa-install.js' not in html and 'manifest.webmanifest' not in html and 'fxInstallButton' not in html
# Package dual-ledger as local-only assets; no requests to the public site.
assert 'finance-dual.html' in html
# Keep the commercial product label independent of the daily-use website version.
html=re.sub(r'<title>FUTURE X AI [^<]+</title>', '<title>FUTURE X AI 6.0 Commercial</title>', html, count=1)
html=re.sub(r'<span class="version">[^<]+</span>', '<span class="version">6.0 Commercial</span>', html, count=1)
html=html.replace('FUTURE X AI 7.0','FUTURE X AI 6.0 Commercial').replace('<span class="version">7.0</span>','<span class="version">6.0 Commercial</span>').replace('FUTURE X AI 5.0','FUTURE X AI 6.0').replace('<!-- Commercial -->','')
html=html.replace('<meta charset="UTF-8">','''<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src https://future-x-ai-commercial.miaofuteam.workers.dev; img-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'">''')
panel='''<section class="panel" id="membership">
<h2>Commercial · 会员中心</h2><p id="member-tier">等待验证</p>
<p class="small" id="member-status" role="status">商业版 · 本地工具免费，AI 需要服务器验证会员。</p>
<div class="tools"><button id="member-buy">订阅 Pro</button><button id="member-restore">恢复购买</button><button id="member-refresh">刷新会员</button><button id="member-manage">管理订阅</button></div>
<div class="tools"><button id="member-key">账户恢复密钥</button><button id="member-import">恢复账户</button></div>
<p class="small"><a href="privacy.html">隐私政策草案 / Privacy notice draft</a></p><p class="small">请保管恢复密钥。未验证的购买、退款、到期或服务离线不会解锁 AI。付费功能尚未正式开放。</p>
</section>'''
assert '<main>' in html and '<script src="app.js?' in html
html=html.replace('<main>','<main>'+panel,1).replace('<script src="app.js?', '<script src="membership.js"></script>\n<script src="app.js?',1)
(dst/'index.html').write_text(html)
app=(root/'app.js').read_text().replace("https://future-x-ai-core.miaofuteam.workers.dev","https://future-x-ai-commercial.miaofuteam.workers.dev").replace("'5.0.0'].includes","'5.0.0','6.0.0'].includes").replace("FUTURE X AI 5.0","FUTURE X AI 6.0")
assert "future-x-ai-core.miaofuteam.workers.dev" not in app
(dst/'app.js').write_text(app)
team=(root/'team.js').read_text().replace('health.version!=="5.0.0"','health.version!=="6.0.0"')
(dst/'team.js').write_text(team)
(dst/'workbench.js').write_bytes((root/'workbench.js').read_bytes())
(dst/'membership.js').write_bytes((root/'commercial/web/membership.js').read_bytes())
for name in ("core7.js", "studio7.js", "studio7.css"):
    (dst/name).write_bytes((root/name).read_bytes())
for name in ("finance-dual.html","finance-dual.css","finance-dual.js","finance-dual-ui.js","finance-xlsx.js","finance-vault.js","finance-insights.js"):
    (dst/name).write_bytes((root/name).read_bytes())
(dst/'privacy.html').write_bytes((root/'commercial/privacy.html').read_bytes())
print("Bundled existing orb, AI features, financial workbench and membership assets")
