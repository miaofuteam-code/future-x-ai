const test=require('node:test'),assert=require('node:assert/strict'),fx=require('../finance-dual.js');
test('recognized bilingual and Malay headers map by name instead of order',()=>{
 for(const [header,expected] of [
 [['Balance','Bank Reference','Total'],{mode:'signed',ref:1,amount:2,debit:-1,credit:-1}],
 [['交易日期','交易編號','借方金額','貸方金額'],{mode:'split',ref:1,amount:-1,debit:2,credit:3}],
 [['Baki','Nombor Rujukan','Amaun'],{mode:'signed',ref:1,amount:2,debit:-1,credit:-1}],
 [['Ｂａｎｋ Ｒｅｆｅｒｅｎｃｅ','Transaction.Amount'],{mode:'signed',ref:0,amount:1,debit:-1,credit:-1}]
 ]){const m=fx.suggestMapping(header);assert.deepEqual(Object.fromEntries(Object.keys(expected).map(k=>[k,m[k]])),expected);assert.equal(fx.mappingValid(header,m),true)}
});
test('unknown headers, duplicate references, multiple amounts and contradictory formats remain unresolved',()=>{
 for(const header of [['Date','Balance'],['Record','Amount'],['Reference','Ref','Amount'],['Reference','Amount','Total'],['Reference','Debit','Credit','Amount'],['Reference','Debit']]){
  const m=fx.suggestMapping(header);assert.equal(fx.mappingValid(header,m),false);
  assert.throws(()=>fx.normalize({header,rows:[]},m),/Map distinct columns/);
 }
 assert.equal(fx.mappingValid(['Ref','Amount'],{mode:'signed',ref:0,amount:0}),false);
 assert.equal(fx.mappingValid(['Ref','Amount'],{mode:'signed',ref:0,amount:-1}),false);
});
test('manual mapping of unknown fields preserves zero-prefixed IDs and exact directional amounts',()=>{
 const p=fx.parse('Date,Record,Total Paid\n2027-01-02,001,100.00\n2027-01-02,002,-50.00');
 const b=fx.parse('Record,Outflow,Inflow\n001,,100.89\n002,50.00,');
 assert.equal(fx.mappingValid(p.header,fx.suggestMapping(p.header)),false);
 const r=fx.reconcile(fx.normalize(p,{mode:'signed',ref:1,amount:2}),fx.normalize(b,{mode:'split',ref:0,debit:1,credit:2}));
 assert.equal(r.counts.match,1);assert.equal(r.counts.difference,1);assert.equal(fx.format(r.delta),'0.89');assert.equal(r.entries[0].ref,'001');
});

test('optional names and dates are independent of matching and ambiguous suggestions',()=>{
 const p=fx.parse('Reference,Amount,Name,Transaction Date,Time\nA,100.00,Alice,2027-01-03,01:58:00\nB,-20.00,,2027-01-02,\nD,5.00,=SUM(1),2027-01-01,02:00\nD,-3.00,<img src=x>,2027-01-02,03:00');
 const b=fx.parse('Reference,Amount,Sender,Recipient,Date\nA,100.00,Alex,Al,2027-01-03T09:58:00+08:00\nC,-20.00,Alex,Other,2027-01-02');
 const pm=fx.suggestMapping(p.header),bm=fx.suggestMapping(b.header);
 assert.equal(pm.person,2);assert.equal(pm.date,3);assert.equal(pm.time,4);assert.equal(bm.person,-1);
 assert.equal(fx.mappingValid(b.header,bm),true);assert.equal(fx.mappingValid(b.header,{...bm,person:1}),false);
 const r=fx.reconcile(fx.normalize(p,pm),fx.normalize(b,{...bm,person:2}));
 assert.equal(r.counts.match,1);assert.equal(r.counts.duplicate,1);assert.equal(r.counts.missingBank,1);assert.equal(r.counts.missingPlatform,1);
 const rows=fx.sourceDetailRows(r);assert.equal(rows.length,7);
 const a=rows.find(row=>row[3]==="A"&&row[0]==="Platform");assert.deepEqual(a.slice(4,11),["Alice","2027-01-03","01:58:00",10000n,10000n,0n,"Incoming"]);
 const d=rows.filter(row=>row[3]==="D");assert.deepEqual(d.map(row=>row.slice(4,11)),[["=SUM(1)","2027-01-01","02:00",500n,500n,0n,"Incoming"],["<img src=x>","2027-01-02","03:00",-300n,0n,300n,"Outgoing"]]);
 assert.equal(rows.find(row=>row[3]==="B")[4],"");
 assert.match(fx.exportSourceCSV(r),/"'=SUM\(1\)"/);
 assert.match(fx.exportCSV(r),/Alice/);
 assert.match(fx.exportReviewCSV(fx.buildReview(r),fx.filterReview(fx.buildReview(r),{status:'all'})),/Alice/);
 const excel=fx.normalize({header:p.header,rows:[{row:10,cells:["A","1","=BAD","46390","0.5"],invalidCols:[2]}]},pm)[0];
 assert.equal(excel.person,"");assert.equal(excel.date,"46390");assert.equal(excel.time,"0.5");assert.equal(excel.error,"");
});
