const test=require('node:test'),assert=require('node:assert/strict'),fx=require('../finance-dual.js');
const make=s=>fx.normalize(fx.parse('Ref,Amount\n'+s),{mode:'signed',ref:0,amount:1});
test('settlement candidates support net sales, fees, refunds and split bank deposits, without confirming duplicates',()=>{
 const r=fx.reconcile(make('A,100\nA,50\nA,-3.11\nA,-10\nB,100\nB,-10\nC,90\nD,10\nD,10'),make('A,136.89\nB,89.11\nC,45\nC,45\nD,10\nD,10'));
 const a=fx.settlementChecks(r);assert.equal(a.exact,2);assert.equal(a.differences,1);assert.deepEqual(a.groups.map(x=>[x.ref,x.delta]),[['A',0n],['B',-89n],['C',0n]]);assert.equal(r.counts.duplicate,4);assert.equal(r.counts.match,0);assert.equal(r.bTotal,0n);assert.equal(r.pTotal,0n);
 const csv=fx.exportSettlementCSV(a,{currency:'MYR',reportDate:'2027-01-01'});assert.match(csv,/"-0.89".*"MYR"/);assert.ok(!csv.includes('"D"'));
});
test('invalid, zero and cross-bank duplicates remain unconfirmed; spreadsheet formula references escaped',()=>{
 const p=make('Z,4\nZ,-4\nI,1\nI,no\nK,10\n=SUM(1),1\n=SUM(1),2');
 const b=fx.combineBanks([{label:'Bank 1',rows:make('Z,0\nI,1\nK,5\n=SUM(1),3')},{label:'Bank 2',rows:make('K,5')}]);const r=fx.reconcile(p,b),a=fx.settlementChecks(r);assert.equal(a.groups.length,1);assert.equal(a.groups[0].ref,'=SUM(1)');assert.match(fx.exportSettlementCSV(a),/"'=SUM\(1\)"/);assert.equal(r.counts.duplicate,4);
});
test('1000 synthetic platform rows: exact amounts, every planted issue detected, no false clean match',()=>{
 const p=[],b=[];let expectedP=0n,expectedB=0n;
 for(let i=0;i<1000;i++){
   const ref='ID'+i,amount=BigInt(i+100)*101n*(i%2?-1n:1n);p.push(ref+','+fx.format(amount));expectedP+=amount;
   if(i>=990)continue;const bankAmount=i>=980?amount-89n:amount;b.push(ref+','+fx.format(bankAmount));expectedB+=bankAmount;
 }
 const r=fx.reconcile(make(p.join('\n')),make(b.join('\n')));
 assert.deepEqual(r.counts,{match:980,difference:10,missingBank:10,missingPlatform:0,duplicate:0,invalid:0});assert.equal(r.pTotal,expectedP);assert.equal(r.bTotal,expectedB);assert.equal(r.delta,expectedB-expectedP);assert.equal(r.entries.filter(x=>x.kind==='match'&&Number(x.ref.slice(2))>=980).length,0);
});
