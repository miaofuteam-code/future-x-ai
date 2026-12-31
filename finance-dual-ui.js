(function(){
  "use strict";
  const $=id=>document.getElementById(id),api=window.FXDual;
  const tables={p:null,b:null},epochs={p:0,b:0};let result=null;const status=t=>{$("runStatus").textContent=t};
  const mapKeys=["Ref","Amount","Debit","Credit"];
  function invalidate(){result=null;$("report").hidden=true;$("rows").replaceChildren();$("counts").replaceChildren();status(tables.p&&tables.b?"栏位已读取，检查映射后开始对账。":"请先读取两份流水。");$("compare").disabled=!(tables.p&&tables.b)}
  function setOptions(side,key,header){
    const el=$(side+key);el.replaceChildren();
    header.forEach((name,i)=>{const opt=document.createElement("option");opt.value=String(i);opt.textContent=name+" [#"+(i+1)+"]";el.append(opt)});
  }
  function guess(header,patterns,fallback){const i=header.findIndex(h=>patterns.some(r=>r.test(h)));return i<0?Math.min(fallback,header.length-1):i}
  function flip(side){const split=$(side+"Mode").value==="split";$(side+"Split").hidden=!split;$(side+"Signed").hidden=split;invalidate()}
  function load(side){
    tables[side]=null;$(side+"Map").hidden=true;invalidate();
    try{
      const t=api.parse($(side+"Text").value);tables[side]=t;
      for(const k of mapKeys)setOptions(side,k,t.header);
      const ref=guess(t.header,[/^(reference|ref|id|transaction.?id|order.?id|编号|订单号|流水号|交易编号)$/i],0);
      const amount=guess(t.header,[/^(signed.?amount|amount|total|金额|交易金额)$/i],ref===0?1:0);
      const debit=guess(t.header,[/^debit$|出款|支出|借方/i],-1),credit=guess(t.header,[/^credit$|入金|收入|贷方/i],-1);
      $(side+"Ref").value=String(ref);$(side+"Amount").value=String(amount);
      if(debit>=0)$(side+"Debit").value=String(debit);
      if(credit>=0)$(side+"Credit").value=String(credit);
      $(side+"Mode").value=debit>=0&&credit>=0&&debit!==credit?"split":"signed";
      $(side+"Map").hidden=false;$(side+"Status").textContent="已读取 "+t.rows.length+" 笔记录、"+t.header.length+" 个栏位。请检查自动识别的栏位。";flip(side);
    }catch(e){$(side+"Status").textContent=e.message;invalidate()}
  }
  function mapping(side){return {mode:$(side+"Mode").value,ref:Number($(side+"Ref").value),amount:Number($(side+"Amount").value),debit:Number($(side+"Debit").value),credit:Number($(side+"Credit").value)}}
  for(const side of ["p","b"]){
    $(side+"Read").onclick=()=>load(side);
    $(side+"Text").oninput=()=>{epochs[side]++;tables[side]=null;$(side+"Map").hidden=true;$(side+"Status").textContent="内容已变更，请重新读取栏位。";invalidate()};
    $(side+"File").onchange=async()=>{
      const file=$(side+"File").files[0];if(!file)return;const epoch=++epochs[side];
      // Clear previous data immediately so failed or pending reads cannot be reconciled.
      tables[side]=null;$(side+"Text").value="";$(side+"Map").hidden=true;invalidate();
      if(file.size>2000000){$(side+"Status").textContent="文件超过 2 MB 限制。";return}
      try{const text=await file.text();if(epochs[side]!==epoch||$(side+"File").files[0]!==file)return;$(side+"Text").value=text;load(side)}catch(e){$(side+"Status").textContent="文件读取失败。"}
    };
    for(const k of mapKeys)$(side+k).onchange=invalidate;
    $(side+"Mode").onchange=()=>flip(side);
  }
  function renderRows(){
    if(!result)return;
    const filter=$("filter").value,arr=result.entries.filter(x=>filter==="all"||(filter==="exceptions"?x.kind!=="match":x.kind===filter));
    $("rows").replaceChildren();
    const f=document.createDocumentFragment();
    for(const x of arr.slice(0,300)){
      const tr=document.createElement("tr");
      for(const value of [x.ref||"—",api.labels[x.kind],api.format(x.pAmount)||"—",api.format(x.bAmount)||"—",api.format(x.delta)||"—",x.p.map(a=>a.row).join(", ")||"—",x.b.map(a=>a.row).join(", ")||"—",x.note||"—"]){const td=document.createElement("td");td.textContent=value;tr.append(td)}
      f.append(tr);
    }
    $("rows").append(f);$("rowCount").textContent="显示 "+Math.min(arr.length,300)+" / "+arr.length+" 组记录。完整报告可导出。";
  }
  $("compare").onclick=()=>{
    if(!tables.p||!tables.b)return;
    invalidate();
    try{
      result=api.reconcile(api.normalize(tables.p,mapping("p")),api.normalize(tables.b,mapping("b")));
      const r=result;
      $("pTotal").textContent=api.format(r.pTotal);$("bTotal").textContent=api.format(r.bTotal);$("delta").textContent=api.format(r.delta);
      $("counts").replaceChildren();
      for(const [k,n] of Object.entries(r.counts)){const art=document.createElement("article"),span=document.createElement("span"),strong=document.createElement("strong");span.textContent=api.labels[k];strong.textContent=String(n);art.append(span,strong);$("counts").append(art)}
      $("reportNotice").textContent="平台 "+r.platformRows+" 笔、银行 "+r.bankRows+" 笔；排除平台 "+r.excludedP+" 笔、银行 "+r.excludedB+" 笔（重复或无效）。"+(r.excludedP+r.excludedB?"净金额仅包含可比记录，非全部流水总额。":"净金额包含所有有效单笔记录。");
      $("filter").value="exceptions";$("report").hidden=false;renderRows();status("对账完成；请复核异常和排除记录。");
    }catch(e){status(e.message);}
  };
  $("filter").onchange=renderRows;
  $("demo").onclick=()=>{
    epochs.p++;epochs.b++;$("pFile").value="";$("bFile").value="";
    $("pText").value="Reference,Amount\nA001,1000.00\nA002,100.00\nA003,50.00\nD001,10.00\nD001,12.00\nI001,abc";
    $("bText").value="Reference,Amount\nA001,1000.00\nA002,100.89\nB001,5.00\nD001,10.00\nI001,1.00";
    load("p");load("b");status("已载入模拟资料（A002 差额 0.89）。按开始对账体验。");
  };
  $("clear").onclick=()=>{for(const side of ["p","b"]){epochs[side]++;tables[side]=null;$(side+"Text").value="";$(side+"File").value="";$(side+"Map").hidden=true;$(side+"Status").textContent="等待资料"}invalidate()};
  $("export").onclick=()=>{if(!result)return;const blob=new Blob([api.exportCSV(result)],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="FUTURE-X-Reconciliation.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
})();
