const test=require('node:test'),assert=require('node:assert/strict'),fx=require('../finance-dual.js'),v=require('../finance-vault.js');
const sample={date:'2026-12-31',currency:'MYR',bankCount:2,platformRows:4,bankRows:5,creditDelta:89n,debitDelta:0n,netDelta:89n,exceptions:2,excluded:3},password='synthetic-test-passphrase-12';
const template=v.makeTemplate('PRIVATE-TEST-TEMPLATE',fx.parse('Reference,Debit,Credit\nA,1,'),{mode:'split',ref:0,debit:1,credit:2});
test('workspace encryption is authenticated, randomized, exact-cent and password protected',async()=>{
 const raw=await v.sealWorkspace([sample],[template],password),again=await v.sealWorkspace([sample],[template],password),first=JSON.parse(raw),second=JSON.parse(again);
 assert.equal(first.format,'FUTURE-X-FINANCE-VAULT');assert.equal(first.iterations,600000);assert.equal(first.cipher,'AES-256-GCM');assert.equal(Buffer.from(first.salt,'base64').length,16);assert.equal(Buffer.from(first.iv,'base64').length,12);
 assert.notEqual(first.salt,second.salt);assert.notEqual(first.iv,second.iv);assert.notEqual(first.data,second.data);assert.ok(!raw.includes('PRIVATE-TEST-TEMPLATE'));assert.ok(!raw.includes(password));assert.ok(!raw.includes('2026-12-31'));assert.deepEqual(await v.open(raw,password),{kind:'workspace',history:[sample],templates:[template]});
 await assert.rejects(v.open(raw,'incorrect-test-passphrase'),/Incorrect password or damaged/);const data=Buffer.from(first.data,'base64');data[10]^=1;await assert.rejects(v.open(JSON.stringify({...first,data:data.toString('base64')}),password),/Incorrect password or damaged/);await assert.rejects(v.open(JSON.stringify({...first,iterations:99999999}),password),/Invalid vault/);await assert.rejects(v.sealWorkspace([],[],'short'),/12/);
});
test('full-report encrypted bytes round trip exactly, invalid types rejected',async()=>{
 const xlsx=new Uint8Array([80,75,3,4,1,2,3,4,5]);const text=await v.sealReport(xlsx,password);const decoded=await v.open(text,password);assert.equal(decoded.kind,'report');assert.deepEqual(decoded.bytes,xlsx);await assert.rejects(v.sealReport(new Uint8Array(5),password));await assert.rejects(v.sealReport(new Uint8Array(v.MAX_REPORT+1),password));await assert.rejects(v.open('x'.repeat(v.MAX_ENVELOPE+1),password));
});
test('templates map unique exact normalized header names after reordering; missing and repeated headers fail',()=>{
 assert.deepEqual(template.columns,{ref:'Reference',debit:'Debit',credit:'Credit'});assert.deepEqual(v.applyTemplate(template,fx.parse('credit,REFERENCE,Debit\n1,A,')),{mode:'split',ref:1,debit:2,credit:0});
 assert.throws(()=>v.applyTemplate(template,fx.parse('Ref,Debit,Credit\nA,1,')),/Missing or ambiguous/);assert.throws(()=>v.applyTemplate(template,fx.parse('Reference,Debit,Credit,CREDIT\nA,1,,')),/Missing or ambiguous/);assert.throws(()=>v.makeTemplate('Dup',fx.parse('Ref,Amount,Amount\nA,1,2'),{mode:'signed',ref:0,amount:1}));assert.equal(v.saveTemplate([template],{...template,name:template.name.toLowerCase()}).length,1);
 assert.throws(()=>v.saveTemplate(Array.from({length:30},(_,i)=>({...template,name:'T'+i})),template),/30/);
});
test('workspace schema rejects duplicates, invalid dates, numbers and inconsistent delta',async()=>{
 await assert.rejects(v.sealWorkspace([sample,sample],[template],password));await assert.rejects(v.sealWorkspace([{...sample,date:'2026-02-30'}],[],password));await assert.rejects(v.sealWorkspace([{...sample,netDelta:1n}],[],password));await assert.rejects(v.sealWorkspace([{...sample,bankCount:9}],[],password));await assert.rejects(v.sealWorkspace([],[{...template,columns:{ref:'Debit',debit:'Debit',credit:'Credit'}}],password));await assert.rejects(v.sealWorkspace([],Array(31).fill(template),password));
});
