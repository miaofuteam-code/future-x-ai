const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const origin='http://127.0.0.1:8877/';
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true}),errors=[],external=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('blob:'))external.push(r.url())});
 const noHan=async(selector)=>assert.doesNotMatch(await page.locator(selector).textContent(),/[\u3400-\u9fff]/);
 const download=async(id)=>{let pending=page.waitForEvent('download');await page.locator(id).click();return fs.readFileSync(await (await pending).path())};
 const load=async(p,b)=>{await page.locator('#pFile').setInputFiles({name:'platform.csv',mimeType:'text/csv',buffer:Buffer.from(p)});await page.locator('#pMap').waitFor({state:'visible'});await page.locator('#bFile').setInputFiles({name:'bank.csv',mimeType:'text/csv',buffer:Buffer.from(b)});await page.locator('#bMap').waitFor({state:'visible'})};
 const p='Bank Reference,Total,Currency\nDEMO-001,120.50,GBP\nDEMO-002,85.00,GBP',b='Ref,Amount,Currency\nDEMO-001,120.50,GBP\nDEMO-002,82.50,GBP';
 await page.goto(origin+'commercial/android/app/src/main/assets/finance-dual.html');page.once('dialog',d=>d.accept());await page.locator('#languageSwitch').click();assert.equal(await page.locator('html').getAttribute('lang'),'en');
 assert.equal(await page.locator('h1').textContent(),'Reconciliation');await load(p,b);
 await page.locator('#reportCurrency').fill('GBP');await page.locator('#reportDate').fill('2027-01-01');await page.locator('#compare').click();
 assert.equal(await page.locator('#pTotal').textContent(),'205.50');assert.equal(await page.locator('#bTotal').textContent(),'203.00');assert.equal(await page.locator('#delta').textContent(),'-2.50');
 assert.match(await page.locator('#currencyStatus').textContent(),/checked sources: 2.*No FX conversion/);assert.match(await page.locator('#rows').textContent(),/DEMO-002.*Amount mismatch/);
 for(const sel of ['header','#pStatus','#bStatus','#runStatus','#report','#dailyHistory','.vaultPanel'])await noHan(sel);
 assert.match(await page.locator('#reportMeta').textContent(),/GBP/);
 fs.mkdirSync('dist/store',{recursive:true});await page.locator('#report').scrollIntoViewIfNeeded();await page.screenshot({path:'dist/store/04-english-gbp.png'});
 const csv=(await download('#export')).toString('utf8');assert.match(csv,/-2\.50/);assert.match(csv,/GBP/);assert.doesNotMatch(csv,/[\u3400-\u9fff]/);
 const xlsx=await download('#exportXlsx');const details=await page.evaluate(async bytes=>{const wb=await FXExcel.open(new Uint8Array(bytes));return (await wb.rows(1)).map(r=>r.cells.map(c=>c?.value||''))},Array.from(xlsx));assert.equal(details.filter(x=>x[0]==='DEMO-002')[0][6],'-2.50');assert.doesNotMatch(JSON.stringify(details),/[\u3400-\u9fff]/);
 await page.locator('.reviewAction').click();assert.match(await page.locator('#reviewFeedback').textContent(),/Marked reviewed/);
 await page.locator('#saveDaily').click();assert.match(await page.locator('#historyRows').textContent(),/GBP/);assert.match(await page.locator('#insightScale').textContent(),/Net difference/);
 await page.locator('#vaultPassword').fill('demo-password-not-real-12');await page.locator('#vaultConfirm').fill('demo-password-not-real-12');await page.locator('#saveLocalVault').click();await page.waitForFunction(()=>document.querySelector('#vaultStatus').textContent.includes('Encrypted summaries and templates saved'));
 const encrypted=await page.evaluate(()=>localStorage.getItem('future-x-finance-vault-12-v1'));assert.ok(encrypted);assert.ok(!encrypted.includes('GBP'));
 await load(p,b.replace('82.50,GBP','82.50,USD'));await page.locator('#compare').click();assert.equal(await page.locator('#report').isVisible(),false);assert.match(await page.locator('#runStatus').textContent(),/Mixed, missing or invalid currency/);await noHan('#runStatus');
 await page.locator('#pFile').setInputFiles({name:'broken.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from('not a workbook')});await page.waitForFunction(()=>document.querySelector('#pStatus').textContent.includes('Invalid .xlsx file'));await noHan('#pStatus');
 // Real XLSX input with same synthetic payout and bank data.
 const fixtures=await page.evaluate(async()=>{let f=async(rows)=>Array.from(await FXExcel.buildWorkbook([{name:'Demo',rows}]));return [await f([['Bank Reference','Total','Currency'],['DEMO-001','120.50','GBP'],['DEMO-002','85.00','GBP']]),await f([['Ref','Amount','Currency'],['DEMO-001','120.50','GBP'],['DEMO-002','82.50','GBP']]) ]});
 for(let i=0;i<2;i++){let side=i?'b':'p';await page.locator('#'+side+'File').setInputFiles({name:side+'.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(fixtures[i])});await page.locator('#'+side+'Map').waitFor({state:'visible'})}
 await page.locator('#compare').click();assert.equal(await page.locator('#delta').textContent(),'-2.50');assert.equal(await page.locator('#pNumberFormat').isDisabled(),true);
 await page.locator('#settlementDemo').click();assert.match(await page.locator('#settlementRows').textContent(),/Difference to verify/);assert.match(await page.locator('#settlementRows').textContent(),/-0.89/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // Language switching always warns about unsaved session data, and retains only existing encrypted archive.
 page.once('dialog',d=>d.dismiss());await page.locator('#languageSwitch').click();assert.equal(await page.locator('html').getAttribute('lang'),'en');
 page.once('dialog',d=>d.accept());await page.locator('#languageSwitch').click();assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');assert.match(await page.locator('h1').textContent(),/双流水对账/);
 await page.locator('#vaultPassword').fill('demo-password-not-real-12');await page.locator('#openLocalVault').click();await page.waitForFunction(()=>document.querySelector('#vaultStatus').textContent.includes('已恢复 1 组日汇总'));assert.match(await page.locator('#historyRows').textContent(),/GBP/);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('PASS: English entry and GBP CSV/XLSX import, exact difference, English CSV/XLSX exports, mixed currency blocked, invalid XLSX error, settlement, reviews, trends, encrypted archive and Chinese switch');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
