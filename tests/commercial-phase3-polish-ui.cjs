const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=process.cwd(),src=path.join(root,'commercial/android/app/src');
const preview=fs.mkdtempSync(path.join(root,'phase3-ui-'));
const base=process.env.FX_UI_BASE||'http://127.0.0.1:8877';
const endpoint='https://future-x-ai-commercial-test.miaofuteam.workers.dev';
const out=path.join(root,'phase3-preview');
const pause=()=>new Promise(r=>setTimeout(r,150));
(async()=>{
 fs.cpSync(path.join(src,'main/assets'),preview,{recursive:true});
 fs.cpSync(path.join(src,'debug/assets'),preview,{recursive:true});
 assert.ok(!fs.readFileSync(path.join(src,'main/assets/index.html'),'utf8').includes('fx-stage-skin'));
 assert.ok(!fs.readFileSync(path.join(src,'main/assets/index.html'),'utf8').includes('phase3-polish.css'));
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.FX_TEST_CHROMIUM?{executablePath:process.env.FX_TEST_CHROMIUM}:{})});
 try{
  for(const width of [320,360,412,768]){
   const page=await browser.newPage({viewport:{width,height:915},reducedMotion:'reduce'});
   let tier='free',sent=0,production=0;
   await page.addInitScript(()=>{window.FutureXNative={postMessage(msg){const d=JSON.parse(msg);if(d.command==='account')setTimeout(()=>window.dispatchEvent(new CustomEvent('futurex-membership',{detail:{type:'account',value:'a'.repeat(64)}})),0);}};});
   await page.route('https://future-x-ai-commercial.miaofuteam.workers.dev/**',route=>{production++;return route.abort();});
   await page.route(endpoint+'/**',async route=>{
    const req=route.request(),url=new URL(req.url()),headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    let data={status:'online',mode:'staging',test:{enabled:true,realAI:false},version:'6.0.0',billing:{enabled:false}};
    if(url.pathname==='/membership/status')data={tier,expiry:tier==='pro'?Date.now()+3600000:null,test:true,realAI:false};
    if(url.pathname==='/api/chat'){sent++;assert.equal(req.headers().authorization,'Bearer '+'a'.repeat(64));data={success:true,reply:'【测试模拟】界面和会员权限已通过。',simulated:true};}
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(data)});
   });
   await page.goto(`${base}/${path.basename(preview)}/index.html`);
   await page.waitForFunction(()=>document.getElementById('member-tier').textContent.includes('测试免费'));
   await page.waitForFunction(()=>/^[a-f0-9]{64}$/.test(document.getElementById('stage-id').value));
   assert.equal(await page.locator('#member-buy').isDisabled(),true);
   assert.equal(await page.locator('#member-restore').isDisabled(),true);
   assert.equal(await page.locator('#member-manage').isDisabled(),true);
   assert.ok(await page.locator('#fx-stage-home').isVisible());
   const layout=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth,nav:document.querySelector('.fx-stage-nav').getBoundingClientRect().bottom,member:document.querySelector('#membership h2').getBoundingClientRect().top}));
   assert.ok(layout.scroll<=layout.viewport+1,JSON.stringify({width,...layout}));
   assert.ok(layout.member>layout.nav&&layout.member<750,JSON.stringify(layout));
   assert.equal(await page.locator('.grid button.card').count(),9);
   assert.equal(await page.locator('#fx-report').count(),1);
   await page.locator('#orbTheme').selectOption('violet');
   assert.equal(await page.locator('.hero').getAttribute('data-orb'),'violet');
   await page.locator('#orbTheme').selectOption('blue');
   if(width===412)await page.screenshot({path:path.join(out,'FUTURE-X-Phase3-Home.png')});
   tier='pro';await page.locator('#member-refresh').click();
   await page.waitForFunction(()=>document.getElementById('member-tier').textContent.includes('测试 Pro'));
   await page.locator('.fx-stage-nav button').first().click();
   assert.equal(await page.locator('#chat').isVisible(),true);
   assert.equal(await page.locator('.orb-mini').isVisible(),false);
   await page.locator('#question').fill('UI mock only');await page.locator('#sendButton').click();
   await page.locator('#messages .bot').filter({hasText:'【测试模拟】界面和会员权限已通过。'}).last().waitFor();
   assert.equal(sent,1); assert.equal(production,0);
   await page.waitForFunction(()=>!document.getElementById('sendButton').disabled);
   if(width===412){await page.locator('#chat').scrollIntoViewIfNeeded();await pause();await page.screenshot({path:path.join(out,'FUTURE-X-Phase3-Chat.png')});}
   await page.locator('#chat .chathead button').click();
   assert.equal(await page.locator('#chat').isVisible(),false);
   assert.equal(await page.locator('.orb-mini').isVisible(),true);
   await page.close();
  }
  console.log('Phase 3 polished preview: 320/360/412/768px, Free/Pro, simulated chat, Orb theme and release isolation passed.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>fs.rmSync(preview,{recursive:true,force:true}));
