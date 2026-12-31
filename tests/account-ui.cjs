const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try {
    const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
    const errors=[],calls=[];
    page.on('pageerror',e=>errors.push(String(e)));
    let mode='closed';
    const token='e'.repeat(64),invite='b'.repeat(24);
    await page.route('https://*.miaofuteam.workers.dev/**',async route=>{
      const req=route.request(),url=new URL(req.url());
      const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:8877',
        'Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'POST,GET,OPTIONS'};
      if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
      calls.push([req.method(),url.pathname]);
      let json;
      if(url.pathname==='/')json={status:'online',engine:'Cloudflare Workers AI'};
      else if(url.pathname==='/health'){
        if(mode==='down')return route.abort();
        json={database:true,ready:mode==='active',registrationEnabled:mode!=='closed'};
      }else if(url.pathname==='/register'||url.pathname==='/login'){
        const body=req.postDataJSON();
        if(url.pathname==='/register')assert.equal(body.invite,invite);
        json={username:'guest1',invite,token};
      }else{
        assert.equal(req.headers().authorization,'Bearer '+token);
        json=url.pathname==='/me'?{referrals:2}:{ok:true};
      }
      await route.fulfill({headers,json});
    });
    const wait=()=>page.waitForFunction(()=>!document.getElementById('accountRefresh').disabled);
    const refresh=async next=>{mode=next;await page.click('#accountRefresh');await wait()};
    await page.goto('http://127.0.0.1:8877/global.html?ref='+invite+'#account');
    await wait();
    assert.equal(await page.textContent('#coreState'),'Online');
    assert.equal(await page.textContent('#accessState'),'Closed');
    assert(await page.isHidden('#accountForm'));
    assert(await page.isDisabled('#accountPass'));
    await page.selectOption('#lang','zh-Hant');
    assert.equal(await page.textContent('#accessState'),'未開放');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await refresh('down');
    assert.equal(await page.textContent('#dbState'),'未能確認');
    assert.equal(await page.textContent('#coreState'),'已連線');
    assert.equal(await page.getAttribute('#account .cta','href'),'./index.html');
    await refresh('pending');
    assert(await page.isDisabled('#accountLogin'));
    assert(calls.every(([method])=>method==='GET'));
    await refresh('active');
    for(const action of ['Register','Login']){
      await page.fill('#accountUser','guest1');
      await page.fill('#accountPass','test-only-password');
      await page.click('#account'+action);
      await wait();
      assert.match(await page.textContent('#accountProfile'),/guest1.*2/);
      assert.equal(await page.inputValue('#accountPass'),'');
      assert(!await page.evaluate(secret=>
        JSON.stringify([localStorage,sessionStorage,location.href]).includes(secret),token));
      await page.click('#accountLogout');
      await wait();
      assert(await page.isVisible('#accountForm'));
      assert.equal(await page.textContent('#accountProfile'),'');
    }
    assert.deepEqual(calls.filter(c=>c[0]==='POST').map(c=>c[1]),['/register','/logout','/login','/logout']);
    assert.deepEqual(errors,[]);
    console.log('PASS mobile service status, closed access, network errors, sign-in and sign-out with simulated responses');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
