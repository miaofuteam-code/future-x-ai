const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const src=path.join(process.cwd(),'commercial/android/app/src');
const preview=fs.mkdtempSync(path.join(os.tmpdir(),'luna-demo-ui-'));
fs.cpSync(path.join(src,'main/assets'),preview,{recursive:true});
fs.cpSync(path.join(src,'debug/assets'),preview,{recursive:true});
assert.ok(!fs.readFileSync(path.join(src,'main/assets/index.html'),'utf8').includes('luna-demo'));
assert.ok(!fs.existsSync(path.join(src,'main/assets/luna-demo.js')));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp'};
const server=http.createServer((request,response)=>{
  const file=path.join(preview,new URL(request.url,'http://localhost').pathname.replace(/^\//,''));
  if(!file.startsWith(preview+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){response.writeHead(404).end();return;}
  response.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});response.end(fs.readFileSync(file));
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.FX_TEST_CHROMIUM?{executablePath:process.env.FX_TEST_CHROMIUM}:{})});
  try{
    for(const width of [320,360,412,768]){
      const page=await browser.newPage({viewport:{width,height:915},reducedMotion:'reduce'});
      const external=[],errors=[];
      let entered=false;
      page.on('pageerror',e=>errors.push(String(e)));
      await page.route('**/*',route=>{
        if(route.request().url().startsWith(base+'/'))return route.continue();
        if(entered)external.push(route.request().url());
        return route.abort();
      });
      await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
      await page.locator('#lunaLaunch').waitFor({state:'hidden'});
      const shortcut=page.locator('#luna-demo-open');
      assert.equal(await shortcut.count(),1);assert.ok(await shortcut.isVisible());
      assert.equal(await page.locator('.fx-stage-quick > *').count(),3);
      assert.ok(await page.evaluate(()=>document.querySelector('#luna-demo-open').getBoundingClientRect().bottom<document.querySelector('.fx-stage-nav').getBoundingClientRect().top));
      entered=true;await shortcut.click();
      assert.ok(await page.locator('#luna-demo').isVisible());
      assert.equal(await page.locator('#luna-demo-rows .ld-row').count(),3);
      assert.match(await page.locator('#luna-demo').textContent(),/不使用 AI 額度、不連銀行/);
      assert.equal(await page.locator('[data-demo-delta]').textContent(),'−RM 425.89');
      assert.equal(await page.locator('#luna-demo-pending').textContent(),'3 筆待核對');
      const mark=page.locator('[data-ref=DEMO-003] .ld-mark');await mark.click();
      assert.equal(await page.locator('#luna-demo-pending').textContent(),'2 筆待核對');
      assert.equal(await mark.getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('[data-demo-delta]').textContent(),'−RM 425.89');
      await mark.click();assert.equal(await page.locator('#luna-demo-pending').textContent(),'3 筆待核對');
      await page.locator('[data-demo-filter=all]').click();
      assert.equal(await page.locator('#luna-demo-rows .ld-row').count(),7);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      for(const el of await page.locator('.ld-values dd,.ld-ledgers dd').all())assert.ok(await el.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
      await page.locator('[data-fx-screen=detail] .fx-stage-back').click();
      assert.ok(await shortcut.isVisible());
      await shortcut.click();assert.equal(await page.locator('#luna-demo-pending').textContent(),'3 筆待核對');
      await page.locator('.ld-start').click();await page.waitForURL('**/finance-dual.html');
      assert.ok(await page.locator('#pText').isVisible());
      assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
      await page.close();
    }
    console.log('PASS: debug-only demo works offline, mobile widths, exact demo figures, manual review, Luna home back navigation and real local tool entry.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server.close();fs.rmSync(preview,{recursive:true,force:true});});
