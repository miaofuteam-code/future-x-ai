const { chromium } = require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,acceptDownloads:true}),errors=[],external=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8877/')&&!r.url().startsWith('blob:'))external.push(r.url())});
 await page.goto('http://127.0.0.1:8877/');await page.locator('h1').waitFor();assert.equal(await page.locator('h1').textContent(),'Luna Finance');
 assert.match(await page.locator('body').textContent(),/不提供雲端 AI/);
 fs.mkdirSync('dist/store',{recursive:true});await page.screenshot({path:'dist/store/01-home.png'});await page.locator('a.primary').click();await page.locator('#settlementDemo').click();await page.locator('#settlementTitle').scrollIntoViewIfNeeded();assert.match(await page.locator('#settlementRows').textContent(),/-0.89/);await page.screenshot({path:'dist/store/02-settlement.png'});
 const download=page.waitForEvent('download');await page.locator('#exportSettlement').click();assert.match(fs.readFileSync(await (await download).path(),'utf8'),/-0.89/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.locator('nav a[href="./index.html"]').click();await page.locator('a[href="privacy.html"]').click();assert.match(await page.locator('body').textContent(),/no internet permission/);await page.screenshot({path:'dist/store/03-privacy.png'});
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 const icon=await browser.newPage({viewport:{width:512,height:512}});await icon.setContent('<body style="margin:0;background:#0b1428;display:flex;height:100vh;align-items:center;justify-content:center"><img src="http://127.0.0.1:8877/luna-brand.svg" width="512" height="512"></body>');await icon.locator('img').evaluate(n=>n.decode());await icon.screenshot({path:'dist/store/icon-512.png'});
 console.log('PASS: public local workspace, sample settlement, CSV export, privacy, screenshots');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
