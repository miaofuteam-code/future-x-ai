const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:412,height:915}});
  let reports=0,payload=null,commands=[],auth='';
  await page.exposeFunction('recordNative',msg=>commands.push(JSON.parse(msg).command));
  await page.addInitScript(()=>{
   window.FutureXNative={postMessage(msg){window.recordNative(msg);const d=JSON.parse(msg);if(d.command==='account')setTimeout(()=>window.dispatchEvent(new CustomEvent('futurex-membership',{detail:{type:'account',value:'a'.repeat(64)}})),0);}};
  });
  await page.route('https://future-x-ai-commercial.miaofuteam.workers.dev/**',async route=>{
   const req=route.request(),url=new URL(req.url());
   const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
   if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
   let body={status:'online',engine:'Cloudflare Workers AI',version:'6.0.0',billing:{enabled:true}};
   if(url.pathname==='/membership/status')body={tier:'pro',expiry:Date.now()+3600000};
   if(url.pathname==='/api/chat')body={success:true,reply:'Mock reply safe to report'};
   if(url.pathname==='/reports'){reports++;payload=req.postDataJSON();auth=req.headers().authorization;body={received:true,id:'mock-report-id'};}
   await route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.goto('http://127.0.0.1:8877/commercial/android/app/src/main/assets/index.html');
  await page.waitForFunction(()=>document.getElementById('member-tier').textContent.includes('Pro'));
  await page.evaluate(()=>fetch('https://future-x-ai-commercial.miaofuteam.workers.dev/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'do not report prompt'})}));
  assert.equal(reports,0);
  await page.locator('#report-latest').click();assert.equal(await page.locator('#report-output').inputValue(),'Mock reply safe to report');
  page.once('dialog',d=>d.dismiss());await page.locator('#report-send').click();assert.equal(reports,0);
  await page.locator('#report-output').fill('User-reviewed excerpt');page.once('dialog',d=>d.accept());await page.locator('#report-send').click();
  await page.waitForFunction(()=>document.getElementById('report-status').textContent.includes('mock-report-id'));
  assert.equal(reports,1);assert.deepEqual(payload,{output:'User-reviewed excerpt',category:'harmful',consent:true});assert.equal(auth,'Bearer '+'a'.repeat(64));
  await page.locator('#member-delete').click();await page.waitForTimeout(200);assert.ok(commands.includes('delete'));
  await page.goto('http://127.0.0.1:8877/commercial/delete-account.html');
  await page.locator('#recovery').fill('b'.repeat(64));await page.locator('#understood').check();await page.locator('#submit').click();assert.equal(await page.locator('#status').textContent(),'Preview only. No request sent.');
  const graphic=await browser.newPage({viewport:{width:1024,height:500},deviceScaleFactor:1});
  await graphic.goto('http://127.0.0.1:8877/commercial/store/feature-graphic.html');
  await graphic.locator('img').evaluate(img=>img.decode());const dimensions=await graphic.locator('img').evaluate(img=>[img.naturalWidth,img.naturalHeight]);assert.deepEqual(dimensions,[512,512]);
  fs.mkdirSync('store-preview',{recursive:true});await graphic.screenshot({path:'store-preview/FUTURE-X-Feature-Graphic-1024x500.png'});
  const png=fs.readFileSync('store-preview/FUTURE-X-Feature-Graphic-1024x500.png');assert.equal(png.readUInt32BE(16),1024);assert.equal(png.readUInt32BE(20),500);
  fs.copyFileSync('icons/fx-512.png','store-preview/FUTURE-X-Icon-512.png');fs.copyFileSync('commercial/store/LISTING.md','store-preview/LISTING.md');
  console.log('Commercial UI consent, deletion command, preview deletion safety and store materials passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
