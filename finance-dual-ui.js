(function(){
  "use strict";
  const $=id=>document.getElementById(id),api=window.FXDual,vault=window.FXVault,insights=window.FXInsights;
  const tables={p:null,b:null},epochs={p:0,b:0},books={p:null,b:null},bookRows={p:null,b:null};let batchDemo=false,result=null,history=[],templates=[],vaultBusy=false,insightDemo=false,activeInsight=null,insightExportBusy=false,threshold=10000n,reviewed=new Set(),page=0,filteredItems=[];const pageSize=100;const bankSides=["b"],bankTemplate=$("bCard").cloneNode(true);const ready=()=>!!tables.p&&bankSides.every(side=>!!tables[side]);const status=t=>{$("runStatus").textContent=t};
  const mapKeys=["Ref","Amount","Debit","Credit"];
  for(const [code,minor] of Object.entries(api.currencies)){const o=document.createElement("option");o.value=code;o.label=code+" · "+minor+" minor digits";$("currencyOptions").append(o)}
  function invalidate(){$("currencyStatus").textContent="";result=null;reviewed=new Set();page=0;filteredItems=[];$("report").hidden=true;$("rows").replaceChildren();$("counts").replaceChildren();status(ready()?"栏位已读取，检查映射后开始对账。":"请先读取平台及所有已添加银行流水。");$("compare").disabled=!ready();refreshVaultControls()}
  function setOptions(side,key,header){
    const el=$(side+key);el.replaceChildren();
    header.forEach((name,i)=>{const opt=document.createElement("option");opt.value=String(i);opt.textContent=name+" [#"+(i+1)+"]";el.append(opt)});
  }
  function guess(header,patterns,fallback){const i=header.findIndex(h=>patterns.some(r=>r.test(h)));return i<0?Math.min(fallback,header.length-1):i}
  function flip(side){const split=$(side+"Mode").value==="split";$(side+"Split").hidden=!split;$(side+"Signed").hidden=split;invalidate()}
  function resetSource(side){books[side]=null;bookRows[side]=null;$(side+"Xlsx").hidden=true;$(side+"Sheet").replaceChildren();$(side+"Head").replaceChildren();}
  function showTable(side,t){
    tables[side]=t;
    $(side+"NumberFormat").value="decimal-dot";$(side+"NumberFormat").disabled=!!books[side];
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
  function mapping(side){return {numberFormat:$(side+"NumberFormat").value,mode:$(side+"Mode").value,ref:Number($(side+"Ref").value),amount:Number($(side+"Amount").value),debit:Number($(side+"Debit").value),credit:Number($(side+"Credit").value)}}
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
    $(side+"NumberFormat").onchange=invalidate;
    $(side+"Mode").onchange=()=>flip(side);
  }
  wire("p");wire("b");
  function bankLabel(side){
    const index=side==="b"?1:Number(side.slice(1)),name=$(side+"Name").value.trim().replace(/[\u0000-\u001f\u007f]/g,"").slice(0,40);
    return "Bank "+index+(name?" — "+name:"");
  }
  function updateBankCount(){$("bankCount").textContent=bankSides.length+" / 5 份银行来源";$("addBank").disabled=bankSides.length>=5;refreshTemplateControls()}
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
    $("reportMeta").textContent="报告日期："+(r.reportDate||"未指定")+"；币别："+(r.currency||"未指定")+"；银行来源 "+r.sources.length+" 份。"+(r.currencyCheck?" "+api.currencySummary(r.currencyCheck):"");
    $("saveDaily").disabled=!(r.reportDate&&r.currency);$("saveStatus").textContent=r.reportDate&&r.currency?"可将此结果加入日汇总。同日期和币别将覆盖该组旧值。":"填写日期及币别，然后重新对账以加入日汇总。";
  }
  function renderHistory(){
    $("historyRows").replaceChildren();
    for(const x of history){const tr=document.createElement("tr");for(const value of [x.date,x.currency,x.bankCount,api.format(x.creditDelta),api.format(x.debitDelta),api.format(x.netDelta),x.exceptions,x.excluded]){const td=document.createElement("td");td.textContent=value;tr.append(td)}const td=document.createElement("td"),btn=document.createElement("button");btn.type="button";btn.textContent="移除";btn.setAttribute("aria-label","移除日汇总 "+x.date+" "+x.currency);btn.onclick=()=>{history=history.filter(h=>h!==x);renderHistory()};td.append(btn);tr.append(td);$("historyRows").append(tr)}
    $("historyStatus").textContent=history.length?"已保留 "+history.length+" / 90 组日汇总（本次页面）。":"尚无日汇总。";$("exportHistory").disabled=$("clearHistory").disabled=!history.length;if(insightDemo){insightDemo=false;$("insightFrom").value=$("insightTo").value=""}refreshInsights();
  }
  $("saveDaily").onclick=()=>{if(!result)return;try{history=api.saveSnapshot(history,api.dailySnapshot(result,result.reportDate,result.currency));renderHistory();$("saveStatus").textContent="已加入 / 更新日汇总："+result.reportDate+" "+result.currency}catch(e){$("saveStatus").textContent=e.message}};
  $("clearHistory").onclick=()=>{history=[];renderHistory()};
  function nativeSave(blob,name){if(!window.FutureXNative?.postMessage)return false;if(blob.size>8*1024*1024){alert("导出文件超过 8 MiB，请缩小报表。");return true;}const reader=new FileReader();reader.onload=()=>{const encoded=String(reader.result).split(",")[1];if(encoded)window.FutureXNative.postMessage(JSON.stringify({action:"saveFinance",name,base64:encoded}));};reader.onerror=()=>alert("导出读取失败");reader.readAsDataURL(blob);return true;}
  function downloadText(text,file){if(nativeSave(new Blob([text],{type:'text/csv'}),file))return;const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  $("exportHistory").onclick=()=>{if(history.length)downloadText(api.exportHistory(history),"FUTURE-X-Daily-History.csv")};
  function insightRows(){return insightDemo?insights.preview():history}
  function updateInsightExports(){const disabled=insightDemo||!activeInsight?.days;$("insightExportCsv").disabled=disabled;$("insightExportXlsx").disabled=disabled||insightExportBusy}
  function refreshInsights(){
    const data=insightRows(),select=$("insightCurrency"),old=select.value,currencies=insights.currencies(data);select.replaceChildren();
    if(!currencies.length){const o=document.createElement("option");o.value="";o.textContent="尚无已记录币别";select.append(o)}
    for(const c of currencies){const o=document.createElement("option");o.value=c;o.textContent=c;select.append(o)}if(currencies.includes(old))select.value=old;
    $("insightPreview").textContent=insightDemo?"返回实际日汇总":"预览模拟趋势";$("insightDemoNotice").hidden=!insightDemo;renderInsights();
  }
  function renderInsights(){
    activeInsight=null;$("insightDisplay").hidden=true;$("insightChart").replaceChildren();updateInsightExports();
    const currency=$("insightCurrency").value,from=$("insightFrom").value,to=$("insightTo").value;
    if(!currency){$("insightStatus").textContent="先加入日汇总，或恢复加密保险库。也可预览模拟趋势。";return}
    try{
      const a=insights.analyze(insightRows(),{currency,from,to}),t=a.total;
      if(!a.days){$("insightStatus").textContent=currency+"：所选日期没有已保存记录。";return}
      activeInsight=a;$("insightStatus").textContent=(insightDemo?"模拟资料｜":"")+currency+"｜"+a.rows[0].date+" 至 "+a.latest.date+"｜"+a.days+" 个有记录日期";
      const values={insightDays:a.days,insightNet:api.format(t.netDelta),insightCredit:api.format(t.creditDelta),insightDebit:api.format(t.debitDelta),insightAbsolute:api.format(t.absoluteNet),insightExceptions:t.exceptions,insightExcluded:t.excluded,insightOffset:t.offsetDays};
      for(const [id,value] of Object.entries(values))$(id).textContent=String(value);
      $("insightCompare").textContent=a.previous?"最近记录 "+a.latest.date+" 净差 "+api.format(a.latest.netDelta)+"；前一有记录日期 "+a.previous.date+" 净差 "+api.format(a.previous.netDelta)+"；变化 "+(a.change>0n?"+":"")+api.format(a.change)+" "+currency+"。":"仅有一日记录，暂无前一记录可比较。";
      $("insightPeak").textContent="最大绝对日净差："+a.peak.date+"，"+api.format(a.peak.netDelta)+" "+currency+"（带符号）。净差为零但仍有异常："+t.zeroNetExceptionDays+" 天。";
      renderTrend();$("insightDisplay").hidden=false;updateInsightExports();
    }catch(e){$("insightStatus").textContent=e.message}
  }
  function renderTrend(){
    if(!activeInsight)return;const data=insights.chart(activeInsight,$("insightMetric").value),amount=!["exceptions","excluded"].includes(data.metric),chart=$("insightChart");
    chart.replaceChildren();
    for(const x of data.points){const row=document.createElement("div");row.className="trendRow";const date=document.createElement("span");date.textContent=x.date;row.append(date);
      const bars=document.createElement("div");bars.className="trendBars";bars.setAttribute("aria-hidden","true");for(const negative of [true,false]){const p=document.createElement("progress");p.className=negative?"trendNegative":"trendPositive";p.max=10000;p.value=(negative?x.value<0n:x.value>0n)?x.scale:0;bars.append(p)}row.append(bars);
      const number=document.createElement("strong");number.className=x.value<0n?"trendMinus":x.value>0n?"trendPlus":"";number.textContent=amount?api.format(x.value):String(x.value);number.setAttribute("aria-label",data.label+" "+number.textContent+(amount?" "+activeInsight.currency:""));row.append(number);chart.append(row);
    }
    $("insightScale").textContent=data.label+"｜最大绝对值 "+(amount?api.format(data.max)+" "+activeInsight.currency:String(data.max))+"；横条以此为满幅基准。";
  }
  $("insightPreview").onclick=()=>{insightDemo=!insightDemo;$("insightFrom").value=$("insightTo").value="";$("insightMetric").value="netDelta";refreshInsights()};
  for(const id of ["insightCurrency","insightFrom","insightTo"])$(id).onchange=renderInsights;
  $("insightMetric").onchange=renderTrend;
  $("insightReset").onclick=()=>{$("insightFrom").value=$("insightTo").value="";renderInsights()};
  $("insightExportCsv").onclick=()=>{if(activeInsight?.days&&!insightDemo)downloadText(api.exportHistory(activeInsight.rows),"FUTURE-X-Filtered-Daily-History.csv")};
  $("insightExportXlsx").onclick=async()=>{if(!activeInsight?.days||insightDemo||insightExportBusy)return;insightExportBusy=true;updateInsightExports();try{const sheets=insights.workbook(activeInsight),bytes=await window.FXExcel.buildWorkbook(sheets);downloadBinary(bytes,"FUTURE-X-Management-Insights.xlsx")}catch(e){$("insightStatus").textContent="管理报表导出失败："+e.message}finally{insightExportBusy=false;updateInsightExports()}};
  refreshInsights();
  const VAULT_KEY="future-x-finance-vault-12-v1";
  function refreshTemplateControls(){
    const bank=$("templateBank"),sel=$("templateSelect"),oldBank=bank.value,oldTemplate=sel.value;
    bank.replaceChildren();for(const side of bankSides){const opt=document.createElement("option");opt.value=side;opt.textContent=side==="b"?"Bank 1":"Bank "+side.slice(1);bank.append(opt)}if(bankSides.includes(oldBank))bank.value=oldBank;
    sel.replaceChildren();if(!templates.length){const opt=document.createElement("option");opt.value="";opt.textContent="尚无模板";sel.append(opt)}
    for(const t of templates){const opt=document.createElement("option");opt.value=t.name;opt.textContent=t.name;sel.append(opt)}if(templates.some(t=>t.name===oldTemplate))sel.value=oldTemplate;
    $("applyTemplate").disabled=$("deleteTemplate").disabled=!templates.length;
  }
  $("saveTemplate").onclick=()=>{try{const side=$("templateBank").value;if(!tables[side])throw Error("请先读取银行流水并确认栏位");const t=vault.makeTemplate($("templateName").value,tables[side],mapping(side));templates=vault.saveTemplate(templates,t);refreshTemplateControls();$("templateSelect").value=t.name;$("templateStatus").textContent="已保存 / 更新模板："+t.name+"（"+templates.length+" / 30）。请保存加密保险库以长期保留。"}catch(e){$("templateStatus").textContent=e.message}};
  $("applyTemplate").onclick=()=>{try{const side=$("templateBank").value,t=templates.find(x=>x.name===$("templateSelect").value);if(!t||!tables[side])throw Error("请先选择模板及读取银行流水");const m=vault.applyTemplate(t,tables[side]);for(const [key,value] of Object.entries(m)){const field=key[0].toUpperCase()+key.slice(1);$(side+field).value=String(value)}flip(side);$("templateStatus").textContent="已套用："+t.name+"，请确认当前栏位后重新对账。"}catch(e){$("templateStatus").textContent=e.message}};
  $("deleteTemplate").onclick=()=>{const name=$("templateSelect").value;templates=templates.filter(t=>t.name!==name);refreshTemplateControls();$("templateStatus").textContent="已从当前页面移除模板；若有旧加密存档，请重新保存以更新。"};
  $("templateSelect").onchange=()=>{$("templateName").value=$("templateSelect").value};
  function storageRead(){try{return {ok:true,value:localStorage.getItem(VAULT_KEY)}}catch{return {ok:false,value:null}}}
  function refreshVaultControls(){
    // No stored password or cleartext. Reading checks only for the presence of ciphertext.
    const x=storageRead(),available=!!x.value;
    $("localVaultStatus").textContent=!x.ok?"此浏览器不允许本机存储；仍可下载加密档案。":available?"此浏览器有加密存档。解密须输入原密码。":"此浏览器尚无加密存档。";
    for(const id of ["downloadVault","saveLocalVault","downloadEncryptedReport","openLocalVault","deleteLocalVault","openVaultFile"])$(id).disabled=vaultBusy;
    $("saveLocalVault").disabled=vaultBusy||!x.ok;$("downloadEncryptedReport").disabled=vaultBusy||!result;$("openLocalVault").disabled=$("deleteLocalVault").disabled=vaultBusy||!available;$("openVaultFile").disabled=vaultBusy||!$("vaultFile").files.length;
  }
  function takePassword(encrypting){
    const a=$("vaultPassword").value,b=$("vaultConfirm").value;$("vaultPassword").value="";$("vaultConfirm").value="";
    vault.checkPassword(a);if(encrypting&&a!==b)throw Error("两次密码不一致，请重新输入");return a;
  }
  function downloadArchive(raw,name){if(nativeSave(new Blob([raw]),name))return;const url=URL.createObjectURL(new Blob([raw],{type:"application/octet-stream"})),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  function downloadBinary(bytes,name){if(nativeSave(new Blob([bytes]),name))return;const url=URL.createObjectURL(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  async function vaultOperation(message,fn){
    if(vaultBusy)return;vaultBusy=true;refreshVaultControls();$("vaultStatus").textContent=message;
    try{await fn()}catch(e){$("vaultStatus").textContent=e.message||"保险库操作失败"}finally{vaultBusy=false;refreshVaultControls()}
  }
  $("downloadVault").onclick=()=>vaultOperation("正在本机加密汇总及模板…",async()=>{const password=takePassword(true),raw=await vault.sealWorkspace(history,templates,password);downloadArchive(raw,"FUTURE-X-Workspace.fxvault");$("vaultStatus").textContent="已生成加密下载档。请妥善保管密码与档案。"});
  $("saveLocalVault").onclick=()=>vaultOperation("正在加密本机存档…",async()=>{const password=takePassword(true),before=storageRead().value;if(before&&!confirm("用当前汇总及模板覆盖旧浏览器密文？请先确认已有备份。")){ $("vaultStatus").textContent="已取消覆盖。";return; }const raw=await vault.sealWorkspace(history,templates,password);if(storageRead().value!==before)throw Error("浏览器存档在加密期间已变更，请重新确认后保存。");try{localStorage.setItem(VAULT_KEY,raw)}catch(e){throw Error("浏览器保存失败；请改为下载加密档案。")} $("vaultStatus").textContent="已保存加密汇总及模板。建议另下载加密备份。"});
  $("downloadEncryptedReport").onclick=()=>vaultOperation("正在生成并加密当前 Excel 报告…",async()=>{if(!result)throw Error("请先完成对账");const password=takePassword(true),snapshot=result,bytes=await window.FXExcel.exportReport(snapshot);if(bytes.length>vault.MAX_REPORT)throw Error("完整 Excel 超过 3 MiB 加密档限制，请改为普通报告导出。");const raw=await vault.sealReport(bytes,password);downloadArchive(raw,"FUTURE-X-Full-Report.fxreport");$("vaultStatus").textContent="已生成完整加密报告（.fxreport），可用本页及原密码解密为 Excel。"});
  async function restoreArchive(raw,password,allowReport){
    const decoded=await vault.open(raw,password);
    if(decoded.kind==="report"){if(!allowReport)throw Error("此处只可恢复汇总及模板存档");downloadBinary(decoded.bytes,"FUTURE-X-Recovered-Report.xlsx");$("vaultStatus").textContent="已恢复普通 Excel 下载。该文件不再加密，请妥善保护。";return}
    if((history.length||templates.length)&&!confirm("以解密存档替换当前页面的日汇总及栏位模板？")){$("vaultStatus").textContent="已取消恢复。";return}
    history=decoded.history;templates=decoded.templates;renderHistory();refreshTemplateControls();$("templateName").value="";$("templateStatus").textContent="已恢复 "+templates.length+" 个栏位模板。";$("vaultStatus").textContent="已恢复 "+history.length+" 组日汇总及 "+templates.length+" 个模板。"
  }
  $("openLocalVault").onclick=()=>vaultOperation("正在解密浏览器存档…",async()=>{const password=takePassword(false),raw=storageRead().value;if(!raw)throw Error("未找到本机加密存档");await restoreArchive(raw,password,false)});
  $("openVaultFile").onclick=()=>vaultOperation("正在本机解密所选文件…",async()=>{const password=takePassword(false),file=$("vaultFile").files[0];$("vaultFile").value="";if(!file||file.size>vault.MAX_ENVELOPE)throw Error("档案缺少或超过 8 MiB");await restoreArchive(await file.text(),password,true)});
  $("deleteLocalVault").onclick=()=>{if(!confirm("删除此浏览器的加密存档？已下载的备份不会删除。"))return;try{localStorage.removeItem(VAULT_KEY);$("vaultStatus").textContent="已删除浏览器密文；当前页面的汇总及模板仍保留。"}catch(e){$("vaultStatus").textContent="无法删除浏览器存档"}refreshVaultControls()};
  $("vaultFile").onchange=refreshVaultControls;
  window.addEventListener("storage",e=>{if(e.key===VAULT_KEY||e.key===null)refreshVaultControls()});
  refreshTemplateControls();refreshVaultControls();
  function renderReview(){
    if(!result)return;
    result.review=api.buildReview(result,threshold,reviewed);const t=result.review.totals;
    for(const [id,n] of Object.entries({reviewHigh:t.high,reviewMedium:t.medium,reviewMatched:t.matched,reviewPending:t.pending}))$(id).textContent=String(n);
    $("reviewProgress").max=Math.max(1,t.pending+t.reviewed);$("reviewProgress").value=t.reviewed;
    $("reviewProgressLabel").textContent="已标记复核 "+t.reviewed+" / "+(t.pending+t.reviewed)+" 组异常。";
    $("reviewGross").textContent="可量化异常的绝对差额合计 "+api.format(t.absoluteDelta)+(result.currency?" "+result.currency:"")+"；"+t.unknown+" 组重复或无效记录无法量化。此合计可能包含双方缺少记录，不是损失金额。";
    $("thresholdStatus").textContent="当前门槛："+api.format(threshold)+(result.currency?" "+result.currency:"")+"；达到门槛的异常列为高优先。";
    $("showHigh").disabled=t.high===0;
  }
  function options(){
    const raw=$("searchAmount").value.trim(),amount=raw?api.cents(raw):null;
    return {status:$("filter").value,priority:$("priorityFilter").value,source:$("sourceFilter").value,query:$("searchQuery").value,amount,reviewState:$("reviewFilter").value,sort:$("sortFilter").value};
  }
  function resetFilters(){
    $("filter").value="exceptions";$("priorityFilter").value="all";$("sourceFilter").value="all";$("reviewFilter").value="all";$("sortFilter").value="priority";$("searchQuery").value="";$("searchAmount").value="";$("reviewFeedback").textContent="";page=0;
  }
  function setupReview(){
    $("sourceFilter").replaceChildren();for(const [value,label] of [["all","所有来源"],["no-bank","没有银行对应记录"],...result.sources.map(x=>[x.source,x.source])]){const opt=document.createElement("option");opt.value=value;opt.textContent=label;$("sourceFilter").append(opt)}
    $("reviewThreshold").value=api.format(threshold);resetFilters();renderReview();
  }
  function renderRows(){
    if(!result)return;
    let arr,error="";try{arr=api.filterReview(result.review,options());}catch(e){arr=[];error=e.message;}
    filteredItems=arr;const totalPages=Math.max(1,Math.ceil(arr.length/pageSize));page=Math.max(0,Math.min(page,totalPages-1));const start=page*pageSize,visible=arr.slice(start,start+pageSize);
    $("rows").replaceChildren();const f=document.createDocumentFragment();
    for(const item of visible){const x=item.entry,tr=document.createElement("tr");
      for(const value of [x.ref||"—",api.labels[x.kind],api.format(x.pAmount)||"—",api.format(x.bAmount)||"—",api.format(x.delta)||"—",x.p.map(a=>a.row).join(", ")||"—",x.b.map(api.sourceLocation).join(", ")||"—",x.note||"—"]){const td=document.createElement("td");td.textContent=value;tr.append(td)}
      const priority=document.createElement("td");priority.textContent=api.priorities[item.priority];priority.dataset.priority=item.priority;priority.title=item.reason;tr.append(priority);
      const action=document.createElement("td");if(item.priority==="matched"){action.textContent="不适用"}else{const button=document.createElement("button");button.type="button";button.className="reviewAction";button.textContent=item.reviewed?"撤销复核":"标记已复核";button.setAttribute("aria-label",button.textContent+" "+(x.ref||"记录 "+(item.index+1)));button.onclick=()=>{
        if(!result)return;if(reviewed.has(item.index))reviewed.delete(item.index);else reviewed.add(item.index);
        $("reviewFeedback").textContent=(reviewed.has(item.index)?"已标记复核：":"已撤销复核：")+(x.ref||"记录 "+(item.index+1))+"。交易对账状态不变。";renderReview();renderRows();
      };action.append(button)}tr.append(action);f.append(tr);
    }
    $("rows").append(f);
    $("rowCount").textContent=error||(arr.length?"显示 "+(start+1)+"–"+(start+visible.length)+" / "+arr.length+" 组筛选记录。":"没有符合条件的记录。");
    $("pageStatus").textContent=(page+1)+" / "+totalPages;$("previousPage").disabled=page===0;$("nextPage").disabled=page>=totalPages-1;$("exportFiltered").disabled=!arr.length;
  }
  for(const id of ["filter","priorityFilter","sourceFilter","reviewFilter","sortFilter"])$(id).onchange=()=>{page=0;renderRows()};
  for(const id of ["searchQuery","searchAmount"])$(id).oninput=()=>{page=0;renderRows()};
  $("resetFilters").onclick=()=>{resetFilters();renderRows()};
  $("previousPage").onclick=()=>{page--;renderRows()};$("nextPage").onclick=()=>{page++;renderRows()};
  $("showHigh").onclick=()=>{resetFilters();$("priorityFilter").value="high";renderRows();$("searchTitle").scrollIntoView({block:"start"})};
  $("applyThreshold").onclick=()=>{if(!result)return;try{const n=api.cents($("reviewThreshold").value);if(n<0n)throw Error("门槛须为非负金额");threshold=n;$("reviewThreshold").value=api.format(n);page=0;renderReview();renderRows()}catch(e){$("thresholdStatus").textContent=e.message+"；仍使用 "+api.format(threshold)+"。"}};
  $("exportFiltered").onclick=()=>{if(result&&filteredItems.length)downloadText(api.exportReviewCSV(result.review,filteredItems,result),"FUTURE-X-Filtered-Review.csv")};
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
  function renderSettlement(r){
    const checks=api.settlementChecks(r);r.settlementChecks=checks;
    $("settlementSummary").textContent="淨額相同待核實 "+checks.exact+" 組；批次差額 "+checks.differences+" 組。原本重複及排除狀態維持不變。";
    $("settlementRows").replaceChildren();
    for(const x of checks.groups.slice(0,100)){
      const tr=document.createElement("tr");
      for(const v of [x.ref,x.p.length,x.b.length,api.format(x.platformNet),api.format(x.bankNet),api.format(x.delta),x.kind==="candidate"?"待核實，非已匹配":"差額待核實"]){const td=document.createElement("td");td.textContent=v;tr.append(td)}
      $("settlementRows").append(tr);
    }
    $("settlementPanel").open=batchDemo;batchDemo=false;
    $("settlementLimit").textContent=checks.groups.length?"顯示 "+Math.min(checks.groups.length,100)+" / "+checks.groups.length+" 組；CSV 包含完整清單及來源行號。":"沒有符合檢查條件的批次；其他重複或無效資料仍須人工核實。";
    $("exportSettlement").disabled=!checks.groups.length;
  }
  $("exportSettlement").onclick=()=>{if(result?.settlementChecks?.groups.length)downloadText(api.exportSettlementCSV(result.settlementChecks,result),"FUTURE-X-Settlement-Review.csv")};
  $("compare").onclick=()=>{
    if(!ready())return;
    invalidate();
    try{
      const date=$("reportDate").value,currency=$("reportCurrency").value.trim().toUpperCase();
      const check=api.currencyCheck([{label:"Platform",table:tables.p},...bankSides.map(side=>({label:bankLabel(side),table:tables[side]}))],currency);
      if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error("请选择有效日期");
      const bank=api.combineBanks(bankSides.map(side=>({label:bankLabel(side),rows:api.normalize(tables[side],{...mapping(side),currency})})));
      result=api.reconcile(api.normalize(tables.p,{...mapping("p"),currency}),bank);result.reportDate=date;result.currency=currency;result.currencyCheck=check;
      $("currencyStatus").textContent=currency?currency+"｜允許 "+check.minorUnits+" 位小數；已核實欄位 "+check.verified.length+" 份，無幣別欄 "+check.unlabelled.length+" 份（須自行核實）。無匯率換算。":"未指定幣別：僅數值核對，不可視為已完成單一幣別財務對帳。";
      const r=result;
      $("pTotal").textContent=api.format(r.pTotal);$("bTotal").textContent=api.format(r.bTotal);$("delta").textContent=api.format(r.delta);
      $("counts").replaceChildren();
      for(const [k,n] of Object.entries(r.counts)){const art=document.createElement("article"),span=document.createElement("span"),strong=document.createElement("strong");span.textContent=api.labels[k];strong.textContent=String(n);art.append(span,strong);$("counts").append(art)}
      $("reportNotice").textContent="平台 "+r.platformRows+" 笔、银行 "+r.bankRows+" 笔；排除平台 "+r.excludedP+" 笔、银行 "+r.excludedB+" 笔（重复或无效）。"+(r.excludedP+r.excludedB?"净金额仅包含可比记录，非全部流水总额。":"净金额包含所有有效单笔记录。");
      renderAudit(r);renderSources(r);renderSettlement(r);setupReview();
      $("report").hidden=false;renderRows();refreshVaultControls();status("对账完成；请复核异常和排除记录。");
    }catch(e){result=null;$("report").hidden=true;refreshVaultControls();status(e.message);}
  };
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
  $("settlementDemo").onclick=()=>{
    clearExtra();$("bName").value="Sample Bank";$("reportDate").value="2027-01-01";$("reportCurrency").value="MYR";
    for(const x of ["p","b"])$(x+"File").value="";
    $("pText").value="Reference,Amount,Type\nBATCH-01,100,Sale\nBATCH-01,50,Sale\nBATCH-01,-3.11,Fee\nBATCH-01,-10,Refund\nBATCH-02,100,Sale\nBATCH-02,-10,Refund";
    $("bText").value="Reference,Amount\nBATCH-01,136.89\nBATCH-02,89.11";
    load("p");load("b");batchDemo=true;$("compare").click();$("settlementTitle").scrollIntoView({block:"start"});
  };
  $("clear").onclick=()=>{clearExtra();$("reportDate").value="";$("reportCurrency").value="";for(const side of ["p","b"]){epochs[side]++;resetSource(side);tables[side]=null;$(side+"Text").value="";$(side+"File").value="";$(side+"Map").hidden=true;$(side+"Status").textContent="等待资料"}invalidate()};
  $("exportXlsx").onclick=async()=>{if(!result)return;const snapshot=result;$("exportXlsx").disabled=true;try{const data=await window.FXExcel.exportReport(snapshot);if(result!==snapshot)return;if(nativeSave(new Blob([data]),"FUTURE-X-Reconciliation.xlsx"))return;const url=URL.createObjectURL(new Blob([data],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})),a=document.createElement("a");a.href=url;a.download="FUTURE-X-Reconciliation.xlsx";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){status("Excel 导出失败："+e.message)}finally{$("exportXlsx").disabled=false}};
  $("export").onclick=()=>{if(!result)return;const blob=new Blob([api.exportCSV(result)],{type:"text/csv;charset=utf-8"});if(nativeSave(blob,"FUTURE-X-Reconciliation.csv"))return;const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="FUTURE-X-Reconciliation.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
})();

