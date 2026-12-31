const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 page.on('dialog',d=>d.accept());
 let calls=[];await page.route('https://future-x-ai-core.miaofuteam.workers.dev/**',async route=>{
 const r=route.request();if(r.method()==='OPTIONS'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'}});return}if(r.method()==='POST'){calls.push(r.postDataJSON());await route.fulfill({headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'},json:{success:true,reply:'TEST ONLY: mock review [K1]'}})}else await route.fulfill({headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'},json:{status:'online',engine:'Cloudflare Workers AI',version:'5.0.0',team:{enabled:true}}})});
 await page.goto('http://127.0.0.1:8877/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'打开 FUTURE X CORE'}).click();
 await page.locator('#fx7profile').fill('使用中文');await page.getByRole('button',{name:'保存偏好'}).click();
 await page.locator('#fx7title').fill('财务对账');await page.locator('#fx7note').fill('核对出款和入金，每日复核差额。');await page.getByRole('button',{name:'保存知识'}).click();
 await page.locator('#fx7title').fill('人事培训');await page.locator('#fx7note').fill('入职资料');await page.getByRole('button',{name:'保存知识'}).click();
 await page.locator('#fx7query').fill('如何对账');await page.getByRole('button',{name:'搜索相关知识'}).click();
 await page.getByRole('button',{name:'预览发送内容'}).click();let prompt=await page.locator('#fx7request').inputValue();assert(prompt.includes('财务对账'));assert(!prompt.includes('人事培训'));assert(!prompt.includes('使用中文'));assert.equal(calls.length,0);
 await page.getByRole('button',{name:'确认发送给 AI'}).click();await page.getByText('TEST ONLY: mock review [K1]').waitFor();assert.equal(calls.length,1);
 await page.getByRole('button',{name:'任务规划',exact:true}).click();await page.locator('#fx7goal').fill('每日对账');await page.getByRole('button',{name:'生成本地计划'}).click();assert((await page.locator('#fx7draft').inputValue()).includes('每日对账'));await page.locator('#panel').getByRole('button',{name:'确认加入任务中心',exact:true}).click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('fx3-tasks')).length),4);
 await page.getByRole('button',{name:'结果检查',exact:true}).click();await page.locator('#fx7review').fill('可能金额 RM100。TODO');await page.getByRole('button',{name:'本地检查'}).click();assert((await page.locator('#fx7checks').textContent()).includes('发现数字 1'));
 await page.getByRole('button',{name:'本机控制台',exact:true}).click();assert((await page.locator('.fx7-metrics').textContent()).includes('4'));await page.screenshot({path:'dashboard-test.png',fullPage:true});
 await page.reload();await page.getByRole('button',{name:'打开 FUTURE X CORE'}).click();assert.equal(await page.locator('.fx7-note').count(),2);assert.equal(await page.locator('#fx7profile').inputValue(),'使用中文');assert.equal(errors.length,0,errors.join('\n'));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);console.log('PASS: mobile UI, local persistence, keyword preview, mock AI request, manual task approval, review, dashboard, no horizontal overflow or JS errors');await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
