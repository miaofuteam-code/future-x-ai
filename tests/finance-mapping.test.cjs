const test=require('node:test'),assert=require('node:assert/strict'),fx=require('../finance-dual.js');
test('recognized bilingual and Malay headers map by name instead of order',()=>{
 for(const [header,expected] of [
 [['Balance','Bank Reference','Total'],{mode:'signed',ref:1,amount:2,debit:-1,credit:-1}],
 [['交易日期','交易編號','借方金額','貸方金額'],{mode:'split',ref:1,amount:-1,debit:2,credit:3}],
 [['Baki','Nombor Rujukan','Amaun'],{mode:'signed',ref:1,amount:2,debit:-1,credit:-1}],
 [['Ｂａｎｋ Ｒｅｆｅｒｅｎｃｅ','Transaction.Amount'],{mode:'signed',ref:0,amount:1,debit:-1,credit:-1}]
 ]){const m=fx.suggestMapping(header);assert.deepEqual(m,expected);assert.equal(fx.mappingValid(header,m),true)}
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
