const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow'});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.route('https://future-x-ai-core.miaofuteam.workers.dev/**',route=>route.abort());
 await page.goto('http://127.0.0.1:8877/index.html');assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'),'./manifest.webmanifest');
 await page.waitForFunction(()=>document.getElementById('fxOfflineState').textContent.includes('已準備'));
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const cacheEntries=await page.evaluate(async()=>{const names=await caches.keys();const name=names.find(n=>n.startsWith('future-x-ai-pwa-offline-'));return (await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname)});
 assert.deepEqual(cacheEntries,['/offline.html']);
 await context.setOffline(true);await page.goto('http://127.0.0.1:8877/index.html');
 await page.getByRole('heading',{name:'離線模式 / Offline'}).waitFor();
 await page.locator('#actual').fill('1000.89');await page.locator('#expected').fill('1000.00');await page.getByRole('button',{name:'計算 / Calculate'}).click();
 assert((await page.locator('#result').textContent()).includes('0.89'));
 await page.locator('#actual').fill('999.01');await page.getByRole('button',{name:'計算 / Calculate'}).click();assert((await page.locator('#result').textContent()).includes('-0.99'));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: manifest, single-resource offline cache, real offline fallback, calculator and mobile layout');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
