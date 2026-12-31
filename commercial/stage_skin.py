"""Debug-only, mobile-first workspace navigation; existing handlers and IDs remain unchanged."""
import re


def enhance_stage_html(html):
    def take(pattern):
        nonlocal html
        matches = list(re.finditer(pattern, html, flags=re.S))
        assert len(matches) == 1, f'Unexpected preview section: {pattern}'
        match = matches[0]
        html = html[:match.start()] + html[match.end():]
        return match.group(0)

    def module(anchor):
        return take(r'<section class="fx7-entry"(?: id="[^"]+")?>(?:(?!</section>).)*?id="' + anchor + r'".*?</section>')

    def folded(title, body, cls="fx-stage-fold"):
        return '<details class="' + cls + '"><summary>' + title + '</summary><div class="fx-stage-fold-content">' + body + '</div></details>'

    def screen(name, body, hidden=True):
        return '<div data-fx-screen="' + name + '"' + (' hidden' if hidden else '') + '>' + body + '</div>'

    def heading(title):
        return '<h1 class="fx-stage-page-title">' + title + '</h1>'

    hero = take(r'<section class="hero">.*?</section>')
    member = take(r'<section class="panel" id="membership">.*?</section>')
    report = take(r'<section class="panel" id="fx-report">.*?</section>')
    cards = take(r'<h2>✦ AI 智能中心</h2>\s*<section class="grid">.*?</section>')
    tools = re.findall(r'<button class="card".*?</button>', cards, re.S)
    assert len(tools) == 9
    modules = {key:module(key) for key in ['fx111text','rebuildtext','titanEngine','ultimateSearch','hyperTask',
        'officeTitle','autoTemplate','liveQuery','nexusExport','devMode','secText','bizPrice']}
    studio = take(r'<section class="fx7-entry"><h2>✦ AI 智能工作台</h2>.*?</section>')
    finance = take(r'<!-- FX_DUAL_WEB_START -->.*?<!-- FX_DUAL_WEB_END -->')
    team = take(r'<section class="team-entry">.*?</section>')
    panel = take(r'<section id="panel" class="panel">.*?</section>')
    chat = take(r'<section id="chat">.*?</section>')
    controls = re.search(r'<div class="orb-controls">.*?</div><p id="orbPreferenceStatus".*?</p>', hero, re.S)
    assert controls, 'Missing Orb controls'

    home = '''<section class="hero fx-stage-hero" id="fx-stage-home">
      <div class="fx-stage-hero-content"><div class="fx-stage-hero-copy">
      <div class="luna-kicker">FUTURE X · 专属助手</div><h1>你好，我是 <span>Luna</span></h1><p>你的 AI · 你的未来</p>
      <button class="fx-stage-primary" type="button" onclick="showChat()">开始对话 <span aria-hidden="true">↗</span></button>
      </div><div class="fx-stage-orb-wrap luna-visual"><div class="luna-halo" aria-hidden="true"></div><div class="luna-depth" aria-hidden="true"><i></i><i></i><i></i></div><img class="luna-portrait" src="luna-realistic.webp" alt="Luna 银蓝色未来科技助手"><button class="orb" onclick="showChat()" aria-label="打开 AI 球">✦</button><span class="luna-state" aria-live="off">待命</span></div></div>
      </section><h2 class="fx-stage-heading">常用功能</h2>
      <nav class="fx-stage-quick" aria-label="常用功能">
      <button type="button" onclick="openTeam5()"><span aria-hidden="true">◈</span><strong>Luna AI 团队</strong><i aria-hidden="true">›</i></button>
      <a href="./finance-dual.html"><span aria-hidden="true">▥</span><strong>双流水对账</strong><i aria-hidden="true">›</i></a>
      <button type="button" onclick="openWorkflow()"><span aria-hidden="true">✓</span><strong>任务中心</strong><i aria-hidden="true">›</i></button>
      </nav><button class="fx-stage-more" type="button" data-fx-go="tools">查看所有工具 <span aria-hidden="true">›</span></button>'''

    def grid(indices):
        return '<section class="grid">' + ''.join(tools[i] for i in indices) + '</section>'

    tool_view = heading('工具') + '<div class="fx-stage-folds">' + ''.join([
        folded('AI 助手与创作', grid([0,1,3,4,5,6]) + team + folded('编程开发',modules['devMode']) + folded('互联网研究',modules['liveQuery']),'fx-stage-category'),
        folded('财务与对账', finance + grid([2]),'fx-stage-category'),
        folded('文档与工作效率', grid([7]) + studio + folded('智能任务分类',modules['hyperTask']) + folded('办公文档',modules['officeTitle']) + folded('自动化流程',modules['autoTemplate']) + folded('知识笔记与任务规划',modules['fx111text']),'fx-stage-category'),
        folded('商业工具', modules['bizPrice'],'fx-stage-category'),
        folded('更多与系统诊断', folded('功能搜索',modules['ultimateSearch']) + folded('系统检测',modules['titanEngine']) + folded('文档与笔记迁移',modules['rebuildtext']) + folded('任务备份',modules['nexusExport']),'fx-stage-category'),
    ]) + '</div>'

    member = member.replace('<h2>Phase 3 Test · 会员中心</h2>', '<h2>会员状态</h2>')
    member = member.replace('<p id="member-tier">', '<div class="fx-stage-tier"><span aria-hidden="true" class="fx-stage-tier-symbol">◎</span><p id="member-tier">')
    member = member.replace('等待验证</p>', '等待验证</p></div>', 1)
    # Leave status and refresh visible; keep commercial controls and recovery details
    # one tap away without removing, enabling or changing their actual behavior.
    member = member.replace('<div class="tools"><button id="member-buy"', '<div class="tools"><button id="member-buy"',1)
    refresh = '<button id="member-refresh">刷新会员</button>'
    assert member.count(refresh) == 1
    member = member.replace(refresh,'',1)
    marker = '<div class="tools"><button id="member-buy"'
    assert marker in member
    before, rest = member.split(marker,1)
    assert rest.endswith('</section>')
    member = before + '<div class="tools">' + refresh + '</div>' + folded('订阅与账户管理',marker + rest[:-len('</section>')]) + '</section>'

    account_view = heading('我的') + '<div class="luna-account-banner"><img src="luna-realistic.webp" alt=""><div><strong>LUNA Edition</strong><small>独立测试 · 非正式订阅</small></div></div>' + member + '<div class="fx-stage-folds">' + (
        folded('外观设置', '<div class="luna-look-controls"><label for="lunaAppearance">Luna 外型</label><select id="lunaAppearance"><option value="realistic">真人感 8D 全息</option><option value="hologram">8D 全息银蓝</option><option value="classic">经典银蓝</option><option value="violet">星夜紫晶</option></select><small>只保存在本机 · 可随时切换</small></div>'+controls.group(0), 'fx-stage-category') +
        folded('记忆与隐私',grid([8])+modules['secText'],'fx-stage-category') +
        folded('内容舉報',report,'fx-stage-category')
    ) + '</div>'

    nav = '''<nav class="fx-stage-nav" aria-label="主导航">
      <button type="button" data-fx-go="home" aria-current="page"><span aria-hidden="true">⌂</span>首页</button>
      <button type="button" data-fx-go="tools"><span aria-hidden="true">▦</span>工具</button>
      <button type="button" data-fx-go="account"><span aria-hidden="true">◎</span>我的</button>
      </nav>'''

    # Chat voice settings stay available without occupying the message area by default.
    chat = chat.replace('<span class="fx-chat-orb248" aria-hidden="true"></span>', '<span class="fx-chat-orb248 luna-chat-avatar" aria-hidden="true"><img src="luna-realistic.webp" alt=""></span>')
    chat = chat.replace('<h2>FUTURE X AI</h2>', '<h2>Luna <small class="luna-chat-state">待命</small></h2>')
    chat = chat.replace('你好！我是 FUTURE X AI 助手。很高兴与你见面！', '你好，我是 Luna，你的 FUTURE X AI 助手。今天想完成什么？')
    chat = chat.replace('通用助手 · Cloudflare Workers AI', '通用助手 · 测试后端',1)
    chat = chat.replace('href="./global.html">← 功能中心 / Workspace','href="#fx-stage-home" onclick="closeChat();return false">← 返回',1)
    voice = re.search(r'<label for="voiceLang".*?</div>(?=\s*<div id="messages")',chat,re.S)
    assert voice
    chat = chat[:voice.start()] + folded('语音与对话设置',voice.group(0),'fx-stage-chat-options') + chat[voice.end():]

    splash = '<div class="luna-launch" id="lunaLaunch" aria-hidden="true"><div class="luna-launch-art"><i></i><img src="luna-brand.svg" alt=""></div><div class="luna-launch-title">FUTURE X <b>AI</b></div><div class="luna-launch-edition">L U N A &nbsp; E D I T I O N</div><p>Your AI. Your Future. Your Luna.</p></div>'
    html = html.replace('<body>', '<body class="fx-stage-skin" data-fx-view="home">'+splash, 1)
    html = html.replace('</head>', '<link rel="stylesheet" href="phase3-polish.css">\n</head>', 1)
    html = html.replace('<div class="logo">FUTURE X</div>', '<div class="logo"><span class="fx-stage-mark" aria-hidden="true"><img src="luna-brand.svg" alt=""></span><span>FUTURE X <b>AI</b><small>LUNA Edition · Test</small></span></div>', 1)
    html = html.replace('<main>', '<main>' + screen('home',home,False) + screen('tools',tool_view) + screen('account',account_view) +
        screen('detail','<button type="button" class="fx-stage-back" onclick="fxNavBack()">← 返回</button>'+panel) + screen('chat',chat), 1)
    html = html.replace('</main>', '</main>' + nav,1)
    # Preserve direct navigation from the old feature-search module, including
    # targets in collapsed account/tool groups.
    html = html.replace("if(target){target.scrollIntoView({block:'center'});target.focus({preventScroll:true})}",
        "if(target){fxStageReveal(target);target.scrollIntoView({block:'center'});target.focus({preventScroll:true})}",1)
    html = html.replace('<script src="membership.js">','<script src="phase3-nav.js"></script>\n<script src="membership.js">',1)
    return html
