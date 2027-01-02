const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:8877/growth/funnel.html');await page.locator('#ratio').waitFor();assert.equal(await page.locator('#ratio').innerText(),'—');
 await page.locator('#from').fill('2027-01-01');await page.locator('#to').fill('2027-01-02');
 await page.locator('[data-channel=tiktok][data-metric=landing]').fill('10');await page.locator('[data-channel=tiktok][data-metric=intent]').fill('5');
 assert.equal(await page.locator('#ratio').innerText(),'50.0%');await page.locator('#save').click();assert.match(await page.locator('#funnelStatus').innerText(),/已儲存/);
 await page.reload();assert.equal(await page.locator('#ratio').innerText(),'50.0%');
 const download=page.waitForEvent('download');await page.locator('#export').click();assert.match((await download).suggestedFilename(),/future-x-intent/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: mobile funnel, save/reload and CSV');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
