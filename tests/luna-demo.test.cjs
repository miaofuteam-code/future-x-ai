const test=require('node:test'),assert=require('node:assert/strict');
const demo=require('../commercial/web/luna-demo.js'),fx=require('../finance-dual.js');
test('fictional pilot data uses existing integer-cent reconciliation and shows three actionable exceptions',()=>{
  const r=demo.calculate();
  assert.equal(r.platformRows,6);assert.equal(r.bankRows,6);
  assert.deepEqual(r.counts,{match:4,difference:1,missingBank:1,missingPlatform:1,duplicate:0,invalid:0});
  assert.equal(r.audit.totals.platform.credit,245000n);assert.equal(r.audit.totals.platform.debit,49000n);
  assert.equal(r.audit.totals.bank.credit,202411n);assert.equal(r.audit.totals.bank.debit,49000n);
  assert.equal(r.pTotal,196000n);assert.equal(r.bTotal,153411n);assert.equal(r.delta,-42589n);
  assert.equal(r.entries.find(e=>e.ref==='DEMO-003').delta,-89n);
  assert.ok(r.entries.every(e=>/^DEMO-\d{3}$/.test(e.ref)));
  const review=fx.buildReview(r);assert.equal(review.totals.pending,3);
  const changed=fx.buildReview(r,10000n,new Set([review.items.find(i=>i.entry.kind==='difference').index]));
  assert.equal(changed.totals.pending,2);assert.equal(r.delta,-42589n);
});
