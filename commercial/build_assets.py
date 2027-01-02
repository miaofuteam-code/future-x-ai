from pathlib import Path
import re
from stage_skin import enhance_stage_html
from i18n.localize import translate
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
# Both languages use the same local-only calculation and encrypted archive.
finance=(dst/'finance-dual.html').read_text()
english=translate(finance).replace('FUTURE X AI · 12.1','Luna Pilot')
(dst/'finance-dual-en.html').write_text(english.replace('</nav>','<a id="languageSwitch" href="./finance-dual.html" lang="zh-Hant">中文</a></nav>',1))
(dst/'finance-dual.html').write_text(finance.replace('</nav>','<a id="languageSwitch" href="./finance-dual-en.html" lang="en">English</a></nav>',1))
(dst/'privacy.html').write_bytes((root/'commercial/privacy.html').read_bytes())
# Debug-only overlay; release assets and the production endpoint are unchanged.
stage=root/'commercial/android/app/src/debug/assets'
stage.mkdir(parents=True,exist_ok=True)
(stage/'phase3-polish.css').write_bytes((root/'commercial/web/phase3-polish.css').read_bytes())
(stage/'pilot-invite.js').write_bytes((root/'commercial/web/pilot-invite.js').read_bytes())
(stage/'phase3-nav.js').write_bytes((root/'commercial/web/phase3-nav.js').read_bytes())
(stage/'luna-memory.js').write_bytes((root/'commercial/web/luna-memory.js').read_bytes())
(stage/'luna-presence.js').write_bytes((root/'commercial/web/luna-presence.js').read_bytes())
for name in ('luna-demo.js','luna-demo.css'):
    (stage/name).write_bytes((root/'commercial/web'/name).read_bytes())
for name in ('luna-portrait.svg','luna-hologram.svg','luna-realistic.webp','luna-brand.svg'):
    (stage/name).write_bytes((root/'commercial/web'/name).read_bytes())
prod='https://future-x-ai-commercial.miaofuteam.workers.dev'
test='https://future-x-ai-commercial-test.miaofuteam.workers.dev'
for name in ('index.html','app.js','team.js','membership.js','privacy.html'):
    content=(dst/name).read_text().replace(prod,test)
    if name=='index.html':
        content=content.replace('Commercial · 会员中心','Phase 3 Test · 会员中心').replace('<p id="member-tier">','<p class="small">独立测试 · 不收费 · 非正式会员</p><p id="member-tier">')
        content=content.replace('<button id="member-buy">','<button id="member-buy" disabled>').replace('<button id="member-restore">','<button id="member-restore" disabled>').replace('<button id="member-manage">','<button id="member-manage" disabled>')
        content=content.replace('<p class="small"><a href="privacy.html">','<p class="small">测试账户 ID（可交给管理员；不是恢复密钥）：</p><textarea id="stage-id" rows="2" readonly></textarea><p class="small"><a href="privacy.html">')
        content=content.replace('<p class="small"><a href="privacy.html">','<div id="pilot-invite"><h3>私人測試邀請</h3><p class="small">限獲批准的測試者；單次兌換 7 日測試 Pro。沒有付款或正式訂閱。</p><label for="pilot-code">邀請碼</label><input id="pilot-code" type="password" maxlength="48" autocomplete="off" autocapitalize="none" spellcheck="false"><button id="pilot-redeem" type="button">兌換測試邀請</button><p id="pilot-status" class="small" role="status"></p></div><p class="small"><a href="privacy.html">',1)
        content=enhance_stage_html(content).replace('<title>FUTURE X AI 6.0 Commercial</title>', '<title>FUTURE X AI · LUNA Edition</title>')
        content=content.replace('</head>', '<link rel="stylesheet" href="luna-demo.css"></head>', 1)
        content=content.replace('</body>', '<script src="pilot-invite.js"></script><script src="luna-memory.js"></script><script src="luna-presence.js"></script><script src="finance-dual.js"></script><script src="luna-demo.js"></script></body>', 1)
    elif name=='privacy.html':
        content=content.replace('<body>','<body><p>Phase 3 独立测试：请勿上传真实个人或财务资料。测试 Pro 不代表正式订阅；实际 AI 可能启用。长期记忆仅在本机保存，明确允许且勾选的内容会附加到聊天请求并由 Cloudflare AI 处理。</p>',1)
    elif name=='app.js':
        content=content.replace("d.engine!=='Cloudflare Workers AI'","(d.mode!=='staging'||d.test?.enabled!==true)")
        content=content.replace("Cloudflare Workers AI · 已收到回覆","测试后端 · 已收到回覆").replace("● AI CONNECTED","● 测试 AI 已连接")
        content=content.replace("+' · Cloudflare Workers AI'","+' · 测试后端'")
        assert "$('chat').style.display='block';" in content and "function closeChat(){$('chat').style.display='none'}" in content and "p.append(content);p.scrollIntoView" in content
        content=content.replace("$('chat').style.display='block';","fxNavOpen('chat');$('chat').style.display='block';",1)
        content=content.replace("function closeChat(){$('chat').style.display='none'}","function closeChat(){$('chat').style.display='none';fxNavBack()}",1)
        content=content.replace("p.append(content);p.scrollIntoView","p.append(content);fxNavOpen('detail');p.scrollIntoView",1)
    elif name=='team.js':
        content=content.replace('● AI CONNECTED','● 测试 AI 已连接')
    elif name=='membership.js':
        content=content.replace("resolveAccount();refresh();","resolveAccount();const active=epoch;const stageField=document.getElementById('stage-id');if(stageField)stageField.value='';crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret)).then(b=>{if(active===epoch&&stageField)stageField.value=Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')}).catch(()=>{if(active===epoch&&stageField)stageField.value='测试账户 ID 暂不可用，请重新打开应用';});refresh();")
        content=content.replace("['/membership/status','/api/chat'","['/membership/status','/membership/pilot','/api/chat'")
        content=content.replace("  await Promise.race([accountReady", "  const requestEpoch=epoch;if(url.pathname==='/membership/pilot'&&(!secret||deleted))throw Error('Account not ready');\n  await Promise.race([accountReady")
        content=content.replace("  if(!secret||deleted)throw Error('会员账户尚未准备好');","  if(!secret||deleted||(url.pathname==='/membership/pilot'&&requestEpoch!==epoch))throw Error('会员账户尚未准备好');")
        content=content.replace("d.billing?.enabled!==true","d.mode!=='staging'||d.test?.enabled!==true")
        content=content.replace("updateTier('未启用支付')","updateTier('测试后端未就绪')")
        content=content.replace('商业后端尚未配置，未启动付款。离线工具仍可使用。','测试后端尚未配置；离线工具仍可使用。')
        content=content.replace("if(!r.ok)throw Error('不可验证');","if(r.status===403){updateTier('等待管理员开通');setStatus('請使用管理員提供的單次邀請碼；也可將測試帳戶 ID 交給管理員（切勿分享恢復密鑰）。');return;}if(!r.ok||state.test!==true)throw Error('不可验证');")
        content=content.replace("'Pro · 已验证':'免费 · 本地工具'","'测试 Pro · 已验证':'测试免费 · 本地工具'")
        content=content.replace("'有效至 '+new Date(state.expiry).toLocaleString()","(state.realAI?'真实 AI 测试':'模拟 AI · 不调用模型')+' · 有效至 '+new Date(state.expiry).toLocaleString()").replace('高级 AI 功能需要有效订阅。实际价格由 Google Play 显示。','免费本地工具可用；测试 Pro 由管理员开通，不收费。')
    if name in ('index.html','app.js','membership.js'):
        phrases={'语音与对话设置':'語音與對話設定','语音语言':'語音語言','语音输入':'語音輸入','朗读回复':'朗讀回覆','清空对话':'清空對話','关闭':'關閉','你好，我是 Luna，你的 FUTURE X AI 助手。今天想完成什么？':'你好，我是 Luna，你的 FUTURE X AI 助手。今天想完成什麼？','请输入问题，系统将检查 Cloudflare AI 引擎。':'請輸入問題，系統將檢查 Cloudflare AI 引擎。','测试后端':'測試後端','输入你的问题':'輸入你的問題','首页':'首頁','常用功能':'常用功能','开始对话':'開始對話','专属助手':'專屬助手','你的 AI · 你的未来':'你的 AI · 你的未來','AI 团队':'AI 團隊','双流水对账':'雙流水對帳','任务中心':'任務中心','查看所有工具':'所有工具','会员状态':'會員狀態','订阅与账户管理':'訂閱與帳戶管理','测试账户 ID':'測試帳戶 ID','等待验证':'等待驗證','测试免费':'測試免費','测试 Pro':'測試 Pro','已验证':'已驗證','刷新会员':'刷新會員','恢复账户':'恢復帳戶','账户恢复密钥':'帳戶恢復密鑰','外观设置':'外觀設定','记忆与隐私':'記憶與隱私','内容舉報':'內容檢舉','等待管理员开通':'等待管理員開通','真实 AI 测试':'真實 AI 測試','模拟 AI':'模擬 AI','有效至':'有效至','未连接':'未連線','测试 AI 已连接':'測試 AI 已連線','连接失败：':'連線失敗：','已收到回覆':'已收到回覆','打开 AI 球':'打開 AI 球'}
        for old,new in phrases.items():content=content.replace(old,new)
        if name=='index.html': content=content.replace('<option value="zh-CN">中文</option>', '<option value="zh-TW">繁體中文</option><option value="zh-CN">简体中文</option>')
    (stage/name).write_text(content)
print("Bundled production assets and isolated Phase 3 debug overlay")

