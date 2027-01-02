const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const {validate,csv}=await import('../growth/funnel-core.mjs');const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto('http://127.0.0.1:8877/growth/weekly.html');await page.locator('#channelRows tr').first().waitFor();
 assert.equal(await page.locator('#token').isDisabled(),true);assert.equal(await page.locator('#syncToken').isDisabled(),true);assert.equal(await page.locator('#syncTraffic').isDisabled(),true);
 const a=validate('2027-01-01','2027-01-07',{tiktok:{landing:'4',intent:'1'}}),b=validate('2027-01-08','2027-01-14',{tiktok:{landing:'9',intent:'3'}});
 await page.locator('#previous').setInputFiles({name:'a.csv',mimeType:'text/csv',buffer:Buffer.from(csv(a))});
 await page.locator('#current').setInputFiles({name:'b.csv',mimeType:'text/csv',buffer:Buffer.from(csv(b))});
 await page.waitForFunction(()=>document.getElementById('delta').textContent==='+5');
 assert.equal(await page.locator('#matched').innerText(),'1 / 10');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: mobile weekly report, local CSV import, validation and protected token input');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
