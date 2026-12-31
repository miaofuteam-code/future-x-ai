/* Debug-preview demonstration. Fictional, in-memory data only; no account, network or AI. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('../../finance-dual.js'));
  else factory(root.FXDual).mount();
})(typeof globalThis!=='undefined'?globalThis:this,function(fx){
  'use strict';
  const platform='Reference,Amount\nDEMO-001,1200.00\nDEMO-002,-250.00\nDEMO-003,800.00\nDEMO-004,-150.00\nDEMO-005,450.00\nDEMO-006,-90.00';
  const bank='Reference,Amount\nDEMO-001,1200.00\nDEMO-002,-250.00\nDEMO-003,799.11\nDEMO-004,-150.00\nDEMO-006,-90.00\nDEMO-007,25.00';
  const labels={match:'一致',difference:'金額不符',missingBank:'銀行缺少流水',missingPlatform:'平台缺少流水'};
  const instructions={difference:'核對原始收款金額及手續費。',missingBank:'查詢原始銀行記錄，確認是否仍待入帳。',missingPlatform:'查詢平台訂單，確認是否需補錄。'};
  const money=value=>value===null?'—':(value<0n?'−':'')+'RM '+fx.format(value<0n?-value:value);
  const signed=value=>value===null?'—':value>0n?'+'+money(value):money(value);
  function calculate(){
    const parse=raw=>fx.normalize(fx.parse(raw),{mode:'signed',ref:0,amount:1});
    return fx.reconcile(parse(platform),parse(bank));
  }
  function mount(){
    const more=document.querySelector('.fx-stage-more');
    if(!more||!fx||document.getElementById('luna-demo-open'))return;
    const shortcuts=document.createElement('div');shortcuts.className='luna-demo-shortcuts';
    more.replaceWith(shortcuts);shortcuts.append(more);
    const open=document.createElement('button');open.id='luna-demo-open';open.type='button';
    open.textContent='免費商業體驗 ›';shortcuts.prepend(open);
    open.addEventListener('click',renderDemo);
  }
  function renderDemo(){
    const result=calculate();
    // Only fixed demo literals and output from our local, synthetic ledger are rendered.
    const markup='<section id="luna-demo" aria-label="本機對帳示範"><div class="ld-head"><span class="ld-badge">DEMO · 模擬資料</span><h2>找出帳目中的差異</h2><p>免費體驗真實對帳流程。僅用虛構資料及本機運算，不需登入、不使用 AI 額度、不連銀行，也不傳送資料。</p></div>'+
      '<div class="ld-summary"><span>淨額差異 · 銀行減平台</span><strong data-demo-delta>'+signed(result.delta)+'</strong><small>不代表實際損失，須核對原始紀錄。</small></div>'+
      '<div class="ld-ledgers">'+[['平台帳本',result.audit.totals.platform,result.pTotal],['銀行帳本',result.audit.totals.bank,result.bTotal]].map(([label,totals,net])=>'<article><h3>'+label+'</h3><dl><div><dt>入金</dt><dd>'+money(totals.credit)+'</dd></div><div><dt>出金</dt><dd>'+money(totals.debit)+'</dd></div><div><dt>淨額</dt><dd>'+money(net)+'</dd></div></dl></article>').join('')+'</div>'+
      '<div class="ld-review"><div class="ld-review-title"><div><h3>交易核對</h3><p>共 '+result.entries.length+' 筆比對 · '+result.counts.match+' 筆一致</p></div><strong id="luna-demo-pending" role="status"></strong></div><div class="ld-filters"><button type="button" data-demo-filter="exceptions" aria-pressed="true">待核對／異常</button><button type="button" data-demo-filter="all" aria-pressed="false">全部交易</button></div><div id="luna-demo-rows"></div></div>'+
      '<p class="ld-note">手動標記僅表示已查看，不會更改金額或消除差異。本示範不保存任何操作。</p><a class="ld-start" href="./finance-dual.html">開始本機對帳 <span aria-hidden="true">›</span></a><p class="ld-note">可匯入自己的帳目；本機對帳不需要 AI 額度。</p></section>';
    panel('商業體驗 · 本機雙流水對帳',markup);
    const demo=document.getElementById('luna-demo'),rows=demo.querySelector('#luna-demo-rows'),pending=demo.querySelector('#luna-demo-pending');
    let onlyExceptions=true;
    const reviewed=new Set();
    const render=()=>{
      const review=fx.buildReview(result,10000n,reviewed);
      const items=review.items.filter(x=>!onlyExceptions||x.priority!=='matched');
      pending.textContent=review.totals.pending+' 筆待核對';
      rows.replaceChildren();
      for(const item of items){
        const e=item.entry,card=document.createElement('article');card.className='ld-row';
        card.dataset.kind=e.kind;card.dataset.ref=e.ref;
        card.innerHTML='<div class="ld-row-head"><strong></strong><span class="ld-status"></span></div><dl class="ld-values"><div><dt>平台</dt><dd>'+money(e.pAmount)+'</dd></div><div><dt>銀行</dt><dd>'+money(e.bAmount)+'</dd></div><div><dt>差額</dt><dd>'+signed(e.delta)+'</dd></div></dl>';
        card.querySelector('strong').textContent=e.ref;card.querySelector('.ld-status').textContent=labels[e.kind];
        if(item.priority!=='matched'){
          const note=document.createElement('p');note.textContent=instructions[e.kind];card.append(note);
          const mark=document.createElement('button');mark.type='button';mark.className='ld-mark';mark.dataset.review=String(item.index);
          mark.setAttribute('aria-pressed',String(item.reviewed));mark.textContent=item.reviewed?'✓ 已查看 · 取消標記':'標記為已查看';card.append(mark);
        }
        rows.append(card);
      }
      demo.querySelectorAll('[data-demo-filter]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.demoFilter==='exceptions')===onlyExceptions)));
    };
    demo.addEventListener('click',event=>{
      const btn=event.target.closest('button');if(!btn)return;
      if(btn.dataset.demoFilter){onlyExceptions=btn.dataset.demoFilter==='exceptions';render();}
      if(btn.dataset.review!==undefined){
        const i=Number(btn.dataset.review);if(reviewed.has(i))reviewed.delete(i);else reviewed.add(i);render();
        rows.querySelector('[data-review="'+i+'"]')?.focus({preventScroll:true});
      }
    });
    render();
  }
  return {calculate,money,mount};
});
