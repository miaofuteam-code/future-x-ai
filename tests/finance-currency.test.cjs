const test=require('node:test'),assert=require('node:assert/strict'),fx=require('../finance-dual.js');
const table=s=>fx.parse(s);
const source=(label,s)=>({label,table:table(s)});
test('22 selected ISO currencies including regional markets and USD GBP; 0-decimal rules',()=>{
 assert.equal(Object.keys(fx.currencies).length,22);
 for(const code of ['VND','JPY','KRW']){assert.equal(fx.currencies[code],0);assert.equal(fx.cents('1,234','decimal-dot',code),123400n);assert.equal(fx.cents('1,234.00','decimal-dot',code),123400n);assert.throws(()=>fx.cents('1,234.01','decimal-dot',code),/fractional/)}
 for(const code of ['MYR','THB','IDR','PHP','KHR','LAK','MMK','USD','GBP'])assert.equal(fx.cents('1,234.56','decimal-dot',code),123456n);
 assert.throws(()=>fx.cents('1.234','decimal-dot','KWD'));assert.throws(()=>fx.currencyCheck([source('A','Ref,Amount\nA,1')],'KWD'),/Unsupported/);
});
test('mixed, missing, unknown and ambiguous source currency fields block reconciliation',()=>{
 const p=source('Platform','Ref,Amount,Currency\nA,5,MYR'),b=source('Bank 1','Ref,Amount,CCY\nA,5,USD');
 assert.throws(()=>fx.currencyCheck([p,b],'MYR'),/Bank 1.*Mixed/);
 assert.throws(()=>fx.currencyCheck([p],''),/Select report currency/);
 for(const v of ['', 'RM', 'XYZ'])assert.throws(()=>fx.currencyCheck([source('A','Ref,Amount,Currency\nA,1,'+v)],'MYR'),/Mixed/);
 assert.throws(()=>fx.currencyCheck([source('A','Ref,Amount,Currency,Settlement Currency\nA,1,THB,USD')],'THB'),/Multiple/);
 assert.throws(()=>fx.currencyCheck([{label:'XLSX',table:{header:['Ref','Amount','Currency'],rows:[{row:3,cells:['A','1','MYR'],invalidCols:[2]}]}}],'MYR'),/Mixed/);
});
test('recognized international currency labels, unlabelled source warning and currency evidence in CSV',()=>{
 const one=source('Platform','Ref,Amount,幣別\nA,100.00,thb'),two=source('Bank','Ref,Amount\nA,99.11');
 const check=fx.currencyCheck([one,two],'THB');assert.deepEqual(check.verified,['Platform']);assert.deepEqual(check.unlabelled,['Bank']);
 const run=fx.reconcile(fx.normalize(one.table,{mode:'signed',ref:0,amount:1,currency:'THB'}),fx.normalize(two.table,{mode:'signed',ref:0,amount:1,currency:'THB'}));
 run.currency='THB';run.reportDate='2027-01-01';run.currencyCheck=check;
 assert.equal(run.delta,-89n);assert.match(fx.exportCSV(run),/Currency check/);assert.match(fx.exportCSV(run),/THB.*without recognised currency column/);
 assert.match(fx.currencySummary(fx.currencyCheck([two],'')),/numeric comparison only/);
});
test('explicit decimal comma and dot modes preserve exact amounts and never guess',()=>{
 assert.equal(fx.cents('1.234,56','decimal-comma','IDR'),123456n);
 assert.equal(fx.cents('(1.234,56)','decimal-comma','EUR'),-123456n);
 assert.equal(fx.cents('0,89','decimal-comma','PHP'),89n);
 assert.equal(fx.cents('1.234,00','decimal-comma','VND'),123400n);
 assert.throws(()=>fx.cents('1.234,89','decimal-comma','VND'));
 assert.throws(()=>fx.cents('1234.56','decimal-comma'));
 assert.throws(()=>fx.cents('1.234,56','decimal-dot'));
 const t=table('Ref;Debit;Credit\nD;1.234,56;\nC;;0,89');
 const x=fx.normalize(t,{mode:'split',ref:0,debit:1,credit:2,numberFormat:'decimal-comma',currency:'IDR'});
 assert.deepEqual(x.map(r=>r.amount),[-123456n,89n]);
});
test('invalid fractional VND entries are excluded, even with a matching duplicate amount',()=>{
 const t=table('Ref,Amount,Currency\nA,100.01,VND\nB,100,VND');
 const m={mode:'signed',ref:0,amount:1,currency:'VND'};
 const x=fx.normalize(t,m);assert.match(x[0].error,/fractional/);const r=fx.reconcile(x,x);assert.equal(r.counts.invalid,1);assert.equal(r.counts.match,1);assert.equal(r.excludedP,1);
});
