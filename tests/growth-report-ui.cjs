const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:8877/growth/report.html');
  await page.waitForFunction(()=>document.querySelector('#coverage').textContent==='0 / 10');
  assert.equal(await page.locator('#total').textContent(),'—');
  await page.locator('#from').fill('2027-01-01');await page.locator('#to').fill('2027-01-02');
  await page.getByLabel('TikTok page views').fill('10');
  await page.getByLabel('Facebook page views').fill('0');
  assert.equal(await page.locator('#coverage').textContent(),'2 / 10');
  assert.equal(await page.locator('#total').textContent(),'10');
  await page.locator('#saveReport').click();assert.match(await page.locator('#reportStatus').textContent(),/已儲存/);
  await page.reload();await page.waitForFunction(()=>document.querySelector('#total').textContent==='10');
  assert.equal(await page.getByLabel('Facebook page views').inputValue(),'0');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#exportReport').click()]);
  assert.equal(download.suggestedFilename(),'future-x-growth-2027-01-01_2027-01-02.csv');
  page.once('dialog',d=>d.accept());await page.locator('#resetReport').click();
  assert.equal(await page.locator('#coverage').textContent(),'0 / 10');
  for(const path of ['report.html','seo.html','luna.html']){
   await page.goto('http://127.0.0.1:8877/growth/'+path);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,path);
  }
  await page.locator('img.art').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('img.art').complete&&document.querySelector('img.art').naturalWidth>0);
  assert.deepEqual(errors,[]);
  console.log('PASS: growth reporting input, local storage, CSV, reset, mobile layout, Luna image');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
