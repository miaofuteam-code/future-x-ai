const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.route('https://future-x-global-account.miaofuteam.workers.dev/**',route=>route.abort());
 await page.goto('http://127.0.0.1:8877/global-admin.html');
 await page.locator('#growthPlatform').selectOption('tiktok');
 await page.locator('#growthLanguage').selectOption('ms');
 assert((await page.locator('#growthMessage').inputValue()).startsWith('Cuba'));
 const href=await page.locator('#growthPreview').getAttribute('href');assert(href.endsWith('/campaign/tiktok.html'));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.goto('http://127.0.0.1:8877/campaign/tiktok.html');
 assert.equal(await page.locator('.cta').getAttribute('href'),'./launch-tiktok.html');
 assert.equal(await page.locator('[data-direct-workspace]').getAttribute('href'),'../index.html');
 await page.locator('.cta').click();
 assert.equal(await page.locator('.cta').getAttribute('href'),'../index.html');
 assert.equal(await page.locator('#fxAnalyticsAllow').isDisabled(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: mobile campaign management, localized copy, actionable preview and no horizontal overflow or JavaScript errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
