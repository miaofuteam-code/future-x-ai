from pathlib import Path
import shutil
from i18n.localize import translate
root=Path(__file__).resolve().parent.parent
target=root/'public-android/app/src/main/assets'
target.mkdir(parents=True,exist_ok=True)
for name in ('finance-dual.html','finance-dual.css','finance-dual.js','finance-dual-ui.js','finance-xlsx.js','finance-vault.js','finance-insights.js'):
    content=(root/name).read_text()
    if name=='finance-dual.html':
        english=translate(content).replace('FUTURE X AI · 12.1','Luna Finance')
        english=english.replace('</nav>','<a id="languageSwitch" href="./finance-dual.html" lang="zh-Hant">中文</a></nav>',1)
        (target/'finance-dual-en.html').write_text(english)
        content=content.replace('FUTURE X AI 12.1','Luna Finance').replace('FUTURE X AI · 12.1','Luna Finance')
        content=content.replace('</nav>','<a id="languageSwitch" href="./finance-dual-en.html" lang="en">English</a></nav>',1)
    (target/name).write_text(content)
for p in (root/'public-android/web').iterdir():
    shutil.copyfile(p,target/p.name)
shutil.copyfile(root/'commercial/web/luna-brand.svg',target/'luna-brand.svg')
assert set(p.name for p in target.iterdir())=={'finance-dual-en.html','finance-dual.html','finance-dual.css','finance-dual.js','finance-dual-ui.js','finance-xlsx.js','finance-vault.js','finance-insights.js','index.html','privacy.html','home.css','luna-brand.svg'}
