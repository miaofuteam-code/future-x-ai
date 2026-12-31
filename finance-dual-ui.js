(function(){
  "use strict";
  const $=id=>document.getElementById(id),api=window.FXDual;
  const tables={p:null,b:null},epochs={p:0,b:0},books={p:null,b:null},bookRows={p:null,b:null};let result=null,history=[];const bankSides=["b"],bankTemplate=$("bCard").cloneNode(true);const ready=()=>!!tables.p&&bankSides.every(side=>!!tables[side]);const status=t=>{$("runStatus").textContent=t};
  const mapKeys=["Ref","Amount","Debit","Credit"];
  function invalidate(){result=null;$("report").hidden=true;$("rows").replaceChildren();$("counts").replaceChildren();status(ready()?"栏位已读取，检查映射后开始对账。":"请先读取平台及所有已添加银行流水。");$("compare").disabled=!ready()}
  function setOptions(side,key,header){
    const el=$(side+key);el.replaceChildren();
    header.forEach((name,i)=>{const opt=document.createElement("option");opt.value=String(i);opt.textContent=name+" [#"+(i+1)+"]";el.append(opt)});
  }
  function guess(header,patterns,fallback){const i=header.findIndex(h=>patterns.some(r=>r.test(h)));return i<0?Math.min(fallback,header.length-1):i}
  function flip(side){const split=$(side+"Mode").value==="split";$(side+"Split").hidden=!split;$(side+"Signed").hidden=split;invalidate()}
  function resetSource(side){books[side]=null;bookRows[side]=null;$(side+"Xlsx").hidden=true;$(side+"Sheet").replaceChildren();$(side+"Head").replaceChildren();}
  function showTable(side,t){
    tables[side]=t;
    for(const k of mapKeys)setOptions(side,k,t.header);
    const ref=guess(t.header,[/^(reference|ref|id|transaction.?id|order.?id|编号|订单号|流水号|交易编号)$/i],0);
    const amount=guess(t.header,[/^(signed.?amount|amount|total|金额|交易金额)$/i],ref===0?1:0);
    const debit=guess(t.header,[/^debit$|出款|支出|借方/i],-1),credit=guess(t.header,[/^credit$|入金|收入|贷方/i],-1);
    $(side+"Ref").value=String(ref);$(side+"Amount").value=String(amount);
    if(debit>=0)$(side+"Debit").value=String(debit);
    if(credit>=0)$(side+"Credit").value=String(credit);
    $(side+"Mode").value=debit>=0&&credit>=0&&debit!==credit?"split":"signed";
    $(side+"Map").hidden=false;$(side+"Status").textContent="已读取 "+t.rows.length+" 笔记录、"+t.header.length+" 个栏位。请检查自动识别的栏位。";flip(side);
  }
  function load(side){
    epochs[side]++;resetSource(side);tables[side]=null;$(side+"Map").hidden=true;invalidate();
    try{showTable(side,api.parse($(side+"Text").value))}catch(e){$(side+"Status").textContent=e.message;invalidate()}
  }
  function selectHead(side){
    tables[side]=null;$(side+"Map").hidden=true;invalidate();
    try{showTable(side,window.FXExcel.toTable(bookRows[side],Number($(side+"Head").value)))}catch(e){$(side+"Status").textContent=e.message}
  }
  async function readSheet(side){
    const book=books[side];if(!book)return;
    const epoch=++epochs[side];bookRows[side]=null;tables[side]=null;$(side+"Map").hidden=true;$(side+"Head").replaceChildren();invalidate();
    $(side+"Status").textContent="正在读取 Excel 工作表…";
    try{
      const rows=await book.rows(Number($(side+"Sheet").value));if(epochs[side]!==epoch||books[side]!==book)return;
      if(rows.length<2)throw Error("工作表需要标题及交易记录");
      bookRows[side]=rows;let best=0,found=false;
      for(let i=0;i<Math.min(rows.length-1,50);i++){
        const row=rows[i],values=Array.from(row.cells,c=>String(c?.value??'').trim()),opt=document.createElement('option');
        opt.value=String(i);opt.textContent="第 "+row.line+" 行："+values.filter(Boolean).slice(0,5).join(" | ").slice(0,140);$(side+"Head").append(opt);
        if(!found&&values.some(v=>/^(reference|ref|id|transaction.?id|order.?id|编号|订单号|流水号|交易编号)$/i.test(v))&&values.some(v=>/amount|debit|credit|金额|入金|出款/i.test(v))){best=i;found=true}
      }
      $(side+"Head").value=String(best);selectHead(side);
    }catch(e){if(epochs[side]===epoch){$(side+"Status").textContent="读取失败："+e.message;invalidate()}}
  }
  function mapping(side){return {mode:$(side+"Mode").value,ref:Number($(side+"Ref").value),amount:Number($(side+"Amount").value),debit:Number($(side+"Debit").value),credit:Number($(side+"Credit").value)}}
  function wire(side){
    $(side+"Read").onclick=()=>load(side);
    $(side+"Text").oninput=()=>{epochs[side]++;resetSource(side);tables[side]=null;$(side+"Map").hidden=true;$(side+"Status").textContent="内容已变更，请重新读取栏位。";invalidate()};
    $(side+"File").onchange=async()=>{
      const file=$(side+"File").files[0];if(!file)return;const epoch=++epochs[side];
      resetSource(side);tables[side]=null;$(side+"Text").value="";$(side+"Map").hidden=true;invalidate();
      const xlsx=/\.xlsx$/i.test(file.name);
      if(file.size>(xlsx?8*1024*1024:2000000)){$(side+"Status").textContent="文件超过 "+(xlsx?"8 MB":"2 MB")+" 限制。";return}
      $(side+"Status").textContent="正在读取文件…";
      try{
        if(xlsx){
          const book=await window.FXExcel.open(new Uint8Array(await file.arrayBuffer()));
          if(epochs[side]!==epoch||$(side+"File").files[0]!==file)return;
          books[side]=book;const sheet=$(side+"Sheet");sheet.replaceChildren();book.sheets.forEach((s,i)=>{const o=document.createElement("option");o.value=String(i);o.textContent=s.name;sheet.append(o)});
          $(side+"Xlsx").hidden=false;await readSheet(side);
        }else{
          if(!/\.(csv|tsv|txt)$/i.test(file.name))throw Error("仅支持 XLSX、CSV 或 TSV");
          const text=await file.text();if(epochs[side]!==epoch||$(side+"File").files[0]!==file)return;$(side+"Text").value=text;load(side);
        }
      }catch(e){if(epochs[side]===epoch)$(side+"Status").textContent="文件读取失败："+e.message}
    };
    $(side+"Sheet").onchange=()=>readSheet(side);$(side+"Head").onchange=()=>selectHead(side);
    for(const k of mapKeys)$(side+k).onchange=invalidate;
    $(side+"Mode").onchange=()=>flip(side);
  }
  wire("p");wire("b");
  function bankLabel(side){
    const index=side==="b"?1:Number(side.slice(1)),name=$(side+"Name").value.trim().replace(/[\u0000-\u001f\u007f]/g,"").slice(0,40);
    return "Bank "+index+(name?" — "+name:"");
  }
  function updateBankCount(){$("bankCount").textContent=bankSides.length+" / 5 份银行来源";$("addBank").disabled=bankSides.length>=5}
  function removeBank(side){
    epochs[side]++;resetSource(side);delete tables[side];$(side+"Card").remove();bankSides.splice(bankSides.indexOf(side),1);updateBankCount();invalidate();
  }
  function addBank(){
    if(bankSides.length>=5)return null;
    let n=2;while(bankSides.includes("b"+n))n++;const side="b"+n,card=bankTemplate.cloneNode(true);
    card.id=side+"Card";for(const x of card.querySelectorAll("[id]"))x.id=side+x.id.slice(1);for(const x of card.querySelectorAll("label[for]"))x.htmlFor=side+x.htmlFor.slice(1);
    card.querySelector("h2").textContent="银行流水 "+n+" / Bank "+n;const button=document.createElement("button");button.type="button";button.className="secondary";button.textContent="移除来源 "+n;button.onclick=()=>removeBank(side);card.querySelector(".sectionhead").append(button);
    bankSides.push(side);tables[side]=null;books[side]=null;bookRows[side]=null;epochs[side]=(epochs[side]||0)+1;$("sources").append(card);wire(side);$(side+"Name").oninput=invalidate;updateBankCount();invalidate();return side;
  }
  function clearExtra(){for(const side of bankSides.slice(1))removeBank(side);$("bName").value="";}
  $("bName").oninput=invalidate;$("addBank").onclick=addBank;
  $("reportDate").onchange=invalidate;$("reportCurrency").oninput=invalidate;
  function renderSources(r){
    $("sourceRows").replaceChildren();
    for(const x of r.sources){const tr=document.createElement("tr");for(const value of [x.source,x.rows,x.excluded,api.format(x.credit),api.format(x.debit),api.format(x.net),x.matched,x.mismatch,x.missingPlatform]){const td=document.createElement("td");td.textContent=value;tr.append(td)}$("sourceRows").append(tr)}
    $("reportMeta").textContent="报告日期："+(r.reportDate||"未指定")+"；币别："+(r.currency||"未指定")+"；银行来源 "+r.sources.length+" 份。";
    $("saveDaily").disabled=!(r.reportDate&&r.currency);$("saveStatus").textContent=r.reportDate&&r.currency?"可将此结果加入日汇总。同日期和币别将覆盖该组旧值。":"填写日期及币别，然后重新对账以加入日汇总。";
  }
  function renderHistory(){
    $("historyRows").replaceChildren();
    for(const x of history){const tr=document.createElement("tr");for(const value of [x.date,x.currency,x.bankCount,api.format(x.creditDelta),api.format(x.debitDelta),api.format(x.netDelta),x.exceptions,x.excluded]){const td=document.createElement("td");td.textContent=value;tr.append(td)}$("historyRows").append(tr)}
    $("historyStatus").textContent=history.length?"已保留 "+history.length+" / 90 组日汇总（本次页面）。":"尚无日汇总。";$("exportHistory").disabled=$("clearHistory").disabled=!history.length;
  }
  $("saveDaily").onclick=()=>{if(!result)return;try{history=api.saveSnapshot(history,api.dailySnapshot(result,result.reportDate,result.currency));renderHistory();$("saveStatus").textContent="已加入 / 更新日汇总："+result.reportDate+" "+result.currency}catch(e){$("saveStatus").textContent=e.message}};
  $("clearHistory").onclick=()=>{history=[];renderHistory()};
  function downloadText(text,file){const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  $("exportHistory").onclick=()=>{if(history.length)downloadText(api.exportHistory(history),"FUTURE-X-Daily-History.csv")};
  function renderRows(){
    if(!result)return;
    const filter=$("filter").value,arr=result.entries.filter(x=>filter==="all"||(filter==="exceptions"?x.kind!=="match":x.kind===filter));
    $("rows").replaceChildren();
    const f=document.createDocumentFragment();
    for(const x of arr.slice(0,300)){
      const tr=document.createElement("tr");
      for(const value of [x.ref||"—",api.labels[x.kind],api.format(x.pAmount)||"—",api.format(x.bAmount)||"—",api.format(x.delta)||"—",x.p.map(a=>a.row).join(", ")||"—",x.b.map(api.sourceLocation).join(", ")||"—",x.note||"—"]){const td=document.createElement("td");td.textContent=value;tr.append(td)}
      f.append(tr);
    }
    $("rows").append(f);$("rowCount").textContent="显示 "+Math.min(arr.length,300)+" / "+arr.length+" 组记录。完整报告可导出。";
  }
  function renderAudit(r){
    const a=r.audit,t=a.totals,v=api.format;
    const nums={pCreditTotal:t.platform.credit,bCreditTotal:t.bank.credit,creditDelta:a.creditDelta,pDebitTotal:t.platform.debit,bDebitTotal:t.bank.debit,debitDelta:a.debitDelta,pNet:r.pTotal,bNet:r.bTotal,auditNetDelta:a.netDelta};
    for(const [id,n] of Object.entries(nums)){$(id).textContent=v(n);$(id).dataset.alert=String(id.toLowerCase().includes("delta")&&n!==0n)}
    $("directionCount").textContent="平台：入金 "+t.platform.creditCount+" 笔、出款 "+t.platform.debitCount+" 笔、零金额 "+t.platform.zeroCount+" 笔；银行：入金 "+t.bank.creditCount+" 笔、出款 "+t.bank.debitCount+" 笔、零金额 "+t.bank.zeroCount+" 笔。";
    $("offsetWarning").hidden=!a.offsetWarning;$("offsetWarning").textContent=a.offsetWarning?"注意：净额差额为零，但入金与出款仍各有差异，可能互相抵消。请分别复核。":"";
    $("candidateSummary").textContent="单一对单一候选 "+a.unique+" 组；多笔同金额、无法确认唯一配对 "+a.ambiguous+" 组。";
    $("candidateRows").replaceChildren();
    const summarize=xs=>xs.slice(0,12).map(x=>x.ref+" ("+(x.source?x.source+" / ":"")+"行 "+x.row+")").join("；")+(xs.length>12?"；另 "+(xs.length-12)+" 笔":"");
    for(const g of a.candidates.slice(0,100)){const tr=document.createElement("tr");for(const value of [v(g.amount),summarize(g.platform),summarize(g.bank),g.kind==="unique"?"单一候选；需核实":"多笔同金额；无法唯一配对"]){const td=document.createElement("td");td.textContent=value;tr.append(td)}$("candidateRows").append(tr)}
    $("candidateLimit").textContent=a.candidates.length?"显示 "+Math.min(a.candidates.length,100)+" / "+a.candidates.length+" 组；完整候选清单在 Excel 的 Candidates 工作表。":"没有符合条件的候选配对。";
  }
  $("compare").onclick=()=>{
    if(!ready())return;
    invalidate();
    try{
      const bank=api.combineBanks(bankSides.map(side=>({label:bankLabel(side),rows:api.normalize(tables[side],mapping(side))})));
      const date=$("reportDate").value,currency=$("reportCurrency").value.trim().toUpperCase();
      if(currency&&!/^[A-Z]{3}$/.test(currency))throw Error("币别须为 3 个英文字母，例如 MYR");
      if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error("请选择有效日期");
      result=api.reconcile(api.normalize(tables.p,mapping("p")),bank);result.reportDate=date;result.currency=currency;
      const r=result;
      $("pTotal").textContent=api.format(r.pTotal);$("bTotal").textContent=api.format(r.bTotal);$("delta").textContent=api.format(r.delta);
      $("counts").replaceChildren();
      for(const [k,n] of Object.entries(r.counts)){const art=document.createElement("article"),span=document.createElement("span"),strong=document.createElement("strong");span.textContent=api.labels[k];strong.textContent=String(n);art.append(span,strong);$("counts").append(art)}
      $("reportNotice").textContent="平台 "+r.platformRows+" 笔、银行 "+r.bankRows+" 笔；排除平台 "+r.excludedP+" 笔、银行 "+r.excludedB+" 笔（重复或无效）。"+(r.excludedP+r.excludedB?"净金额仅包含可比记录，非全部流水总额。":"净金额包含所有有效单笔记录。");
      renderAudit(r);renderSources(r);
      $("filter").value="exceptions";$("report").hidden=false;renderRows();status("对账完成；请复核异常和排除记录。");
    }catch(e){result=null;$("report").hidden=true;status(e.message);}
  };
  $("filter").onchange=renderRows;
  $("demo").onclick=()=>{
    clearExtra();$("reportDate").value="";$("reportCurrency").value="";
    epochs.p++;epochs.b++;$("pFile").value="";$("bFile").value="";
    $("pText").value="Reference,Amount\nA001,1000.00\nA002,100.00\nA003,50.00\nD001,10.00\nD001,12.00\nI001,abc";
    $("bText").value="Reference,Amount\nA001,1000.00\nA002,100.89\nB001,5.00\nD001,10.00\nI001,1.00";
    load("p");load("b");status("已载入模拟资料（A002 差额 0.89）。按开始对账体验。");
  };
  $("auditDemo").onclick=()=>{
    clearExtra();$("reportDate").value="";$("reportCurrency").value="";
    epochs.p++;epochs.b++;$("pFile").value="";$("bFile").value="";
    $("pText").value="Reference,Amount\nA001,100\nA002,-20\nP300,50\nP400,-10\nPAMB1,7\nPAMB2,7";
    $("bText").value="Reference,Amount\nA001,110\nA002,-30\nB300,50\nB400,-10\nBAMB1,7\nBAMB2,7";
    load("p");load("b");status("模拟：净额差异为零，入金与出款各差 10.00，并含候选配对。");
  };
  $("multiDemo").onclick=()=>{
    clearExtra();const side=addBank();$("bName").value="Demo A";$(side+"Name").value="Demo B";$("reportDate").value="2026-12-31";$("reportCurrency").value="MYR";
    for(const x of ["p",...bankSides]){$(x+"File").value="";}
    $("pText").value="Reference,Amount\nA,100.00\nB,-25.00\nC,50.00\nD,10.00";
    $("bText").value="Reference,Amount\nA,100.89\nD,10.00";
    $(side+"Text").value="Reference,Debit,Credit\nB,25.00,\nC,,50.00\nD,,10.00";
    for(const x of ["p",...bankSides])load(x);status("多银行模拟：A 差额 0.89，D 跨来源重复；按开始对账。");
  };
  $("clear").onclick=()=>{clearExtra();$("reportDate").value="";$("reportCurrency").value="";for(const side of ["p","b"]){epochs[side]++;resetSource(side);tables[side]=null;$(side+"Text").value="";$(side+"File").value="";$(side+"Map").hidden=true;$(side+"Status").textContent="等待资料"}invalidate()};
  $("exportXlsx").onclick=async()=>{if(!result)return;const snapshot=result;$("exportXlsx").disabled=true;try{const data=await window.FXExcel.exportReport(snapshot);if(result!==snapshot)return;const url=URL.createObjectURL(new Blob([data],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})),a=document.createElement("a");a.href=url;a.download="FUTURE-X-Reconciliation.xlsx";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){status("Excel 导出失败："+e.message)}finally{$("exportXlsx").disabled=false}};
  $("export").onclick=()=>{if(!result)return;const blob=new Blob([api.exportCSV(result)],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="FUTURE-X-Reconciliation.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
})();

