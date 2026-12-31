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
<div class="tools"><button id="member-key">账户恢复密钥</button><button id="member-import">恢复账户</button><button id="member-delete">删除账户 / Delete account</button></div>
<p class="small"><a href="privacy.html">隐私政策及使用条款 / Privacy &amp; terms</a></p><p class="small">请保管恢复密钥。未验证的购买、退款、到期或服务离线不会解锁 AI。付费功能尚未正式开放。</p>
</section>
<section class="panel" id="fx-report">
<h2>AI 内容舉報 / Report AI content</h2>
<p class="small">仅在你确认时发送下方文字及类别。请先删除个人资料、凭证和财务数据；不会自动发送提示词或完整聊天。</p>
<label for="report-category">原因 / Reason</label>
<select id="report-category"><option value="harmful">不当或有害 / Harmful</option><option value="privacy">隐私 / Privacy</option><option value="misleading">误导 / Misleading</option><option value="other">其他 / Other</option></select>
<label for="report-output">选择或修订要舉報的 AI 回复（最多 1500 字符）</label>
<textarea id="report-output" rows="4" maxlength="1500" placeholder="最近 AI 回复可复制到此处"></textarea>
<div class="tools"><button id="report-latest">载入最近回复 / Load latest</button><button id="report-send">提交舉報 / Submit</button></div>
<p id="report-status" role="status" class="small">尚未提交。</p></section>'''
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
