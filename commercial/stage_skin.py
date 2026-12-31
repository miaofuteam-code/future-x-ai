"""Presentation-only skin for the isolated Phase 3 debug build."""
import re


def enhance_stage_html(html):
    def take(pattern):
        nonlocal html
        matches = list(re.finditer(pattern, html, flags=re.S))
        assert len(matches) == 1, f'Unexpected preview section: {pattern}'
        match = matches[0]
        html = html[:match.start()] + html[match.end():]
        return match.group(0)

    hero = take(r'<section class="hero">.*?</section>')
    member = take(r'<section class="panel" id="membership">.*?</section>')
    report = take(r'<section class="panel" id="fx-report">.*?</section>')
    cards = take(r'<h2>✦ AI 智能中心</h2>\s*<section class="grid">.*?</section>')
    # The existing Orb controls, buttons and JS IDs must remain intact.
    controls = re.search(r'<div class="orb-controls">.*?</div><p id="orbPreferenceStatus".*?</p>', hero, re.S)
    assert controls, 'Missing Orb controls'
    hero = '''<section class="hero fx-stage-hero" id="fx-stage-home">
      <div class="fx-stage-hero-content"><div class="fx-stage-hero-copy">
        <h1>你的 AI 工作台</h1><p>智能对话、创作与工作流程，一处开启。</p>
        <button class="fx-stage-primary" type="button" onclick="showChat()">开始对话 <span aria-hidden="true">↗</span></button>
        </div><div class="fx-stage-orb-wrap"><button class="orb" onclick="showChat()" aria-label="打开 AI 球">✦</button></div></div>
      ''' + controls.group(0) + '''</section>'''
    navigation = '''<nav class="fx-stage-nav" aria-label="快捷功能">
      <button type="button" onclick="showChat()"><span aria-hidden="true">✦</span>AI 对话</button>
      <button type="button" onclick="openTeam5()"><span aria-hidden="true">◈</span>AI 团队</button>
      <a href="./finance-dual.html"><span aria-hidden="true">▥</span>双流水对账</a>
      <a href="#membership"><span aria-hidden="true">◎</span>会员中心</a>
      </nav>'''
    member = member.replace('<h2>Phase 3 Test · 会员中心</h2>',
        '<div class="fx-stage-section-head"><h2>会员中心</h2><span class="fx-stage-test-label">测试版</span></div>')
    member = member.replace('<p id="member-tier">', '<div class="fx-stage-tier"><span aria-hidden="true" class="fx-stage-tier-symbol">◎</span><p id="member-tier">')
    member = member.replace('等待验证</p>', '等待验证</p></div>', 1)
    member = member.replace('<p class="small"><a href="privacy.html">','<p class="fx-stage-member-links"><a href="#fx-report">内容舉報</a><span aria-hidden="true">·</span><a href="privacy.html">')
    cards = cards.replace('<h2>✦ AI 智能中心</h2>', '<h2 class="fx-stage-heading">智能工具</h2>', 1)
    html = html.replace('<body>', '<body class="fx-stage-skin">', 1)
    html = html.replace('</head>', '<link rel="stylesheet" href="phase3-polish.css">\n</head>', 1)
    html = html.replace('<div class="logo">FUTURE X</div>', '<div class="logo"><span class="fx-stage-mark" aria-hidden="true">✦</span><span>FUTURE X <b>AI</b><small>Phase 3 Test</small></span></div>', 1)
    html = html.replace('<main>', '<main>' + hero + navigation + member + cards, 1)
    html = html.replace('</main>', report + '</main>', 1)
    html = html.replace('通用助手 · Cloudflare Workers AI', '通用助手 · 测试后端', 1)
    # The chat is the core experience; keep existing copy/retry/stop controls.
    html = html.replace('href="./global.html">← 功能中心 / Workspace', 'href="#fx-stage-home" onclick="closeChat()">← 返回工作台', 1)
    return html
