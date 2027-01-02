(function(){
  "use strict";
  const english=document.documentElement.lang==="en",L=(zh,en)=>english?en:zh;
  const swap=document.getElementById("languageSwitch");if(swap)swap.addEventListener("click",e=>{if(!confirm(L("切換語言將離開本頁；未匯出或加密保存的資料會清除。繼續？","Switch language? Unsaved data and review marks in this session will be lost. Export or save an encrypted archive first.")))e.preventDefault()});
  const $=id=>document.getElementById(id),api=window.FXDual,vault=window.FXVault,insights=window.FXInsights;
  const tables={p:null,b:null},epochs={p:0,b:0},books={p:null,b:null},bookRows={p:null,b:null};let batchDemo=false,result=null,history=[],templates=[],vaultBusy=false,insightDemo=false,activeInsight=null,insightExportBusy=false,threshold=10000n,reviewed=new Set(),page=0,filteredItems=[];const pageSize=100;const bankSides=["b"],bankTemplate=$("bCard").cloneNode(true);const loaded=()=>!!tables.p&&bankSides.every(side=>!!tables[side]);const ready=()=>loaded()&&["p",...bankSides].every(side=>api.mappingValid(tables[side].header,mapping(side)));const status=t=>{$("runStatus").textContent=t};
  const mapKeys=["Ref","Amount","Debit","Credit","Person","Date","Time"];const optionalKeys=["Person","Date","Time"];
  for(const [code,minor] of Object.entries(api.currencies)){const o=document.createElement("option");o.value=code;o.label=code+" · "+minor+" minor digits";$("currencyOptions").append(o)}
  function invalidate(){$("currencyStatus").textContent="";result=null;reviewed=new Set();page=0;filteredItems=[];$("report").hidden=true;$("rows").replaceChildren();$("counts").replaceChildren();for(const side of ["p",...bankSides])if(tables[side])renderMapping(side);renderLedger();status(ready()?L("栏位已读取，请核实每份映射及金额方向后开始对账。","Columns read. Verify every mapping and amount direction, then reconcile."):loaded()?L("请为每份流水选择不同且完整的正确栏位。","Select distinct required columns for each source."):L("请先读取平台及所有已添加银行流水。","Read the platform and every added bank source first."));$("compare").disabled=!ready();refreshVaultControls()}
  function columnLetter(i){let out="";do{out=String.fromCharCode(65+i%26)+out;i=Math.floor(i/26)-1}while(i>=0);return out}
  function setOptions(side,key,header){
    const el=$(side+key);el.replaceChildren();const empty=document.createElement("option");empty.value="";empty.textContent=optionalKeys.includes(key)?L("未提供 / 不选择","Not provided / skip"):L("请选择栏位","Select column");el.append(empty);
    header.forEach((name,i)=>{const opt=document.createElement("option");opt.value=String(i);opt.textContent=name+" ["+columnLetter(i)+"]";el.append(opt)});
  }
  function flip(side){const mode=$(side+"Mode").value;$(side+"Split").hidden=mode!=="split";$(side+"Signed").hidden=mode!=="signed";invalidate()}
  function renderMapping(side){
    const t=tables[side],m=mapping(side),prefix=L("已读取 ","Read ")+t.rows.length+L(" 笔记录、"," rows, ")+t.header.length+L(" 个栏位。 "," columns. ");
    if(!api.mappingValid(t.header,m)){
      $(side+"Status").textContent=prefix+(m.mode?L("请手动选择不同的交易编号及金额栏；不猜测未知或重复表头。","Select distinct reference and amount columns manually. Unknown or duplicate headers are not guessed."):L("侦测到多种金额栏，请选择金额格式并确认映射。","Multiple amount formats detected. Select a format and verify its columns."));return
    }
    const names=m.mode==="split"?[t.header[m.ref],t.header[m.debit],t.header[m.credit]]:[t.header[m.ref],t.header[m.amount]];
    const samples=api.normalize({...t,rows:t.rows.slice(0,3)},m).map(r=>L("第 ","Row ")+r.row+": "+(r.error?L("待核实","Review"):api.format(r.amount)));const details=api.normalize({...t,rows:t.rows.slice(0,3)},m).map(r=>L("第 ","Row ")+r.row+": "+(r.person||L("姓名未提供","Name not provided"))+" | "+(r.date||L("日期未提供","Date not provided"))+" | "+(r.time||L("时间未提供","Time not provided")));
    $(side+"Status").textContent=prefix+L("映射：","Mapping: ")+names.map(x=>String(x).slice(0,60)).join(" → ")+L("。金额预览（入金正、出款负，尚未核实币别）：",". Amount preview (credit +, debit −, currency not yet validated): ")+samples.join(" · ")+L("。请人工确认后对账。",". Verify before reconciling.")+L(" 交易资料："," Transaction details: ")+details.join(" · ");
  }
  function resetSource(side){books[side]=null;bookRows[side]=null;$(side+"SheetInfo").textContent="";$(side+"StartRow").value="";$(side+"Xlsx").hidden=true;$(side+"Sheet").replaceChildren();$(side+"Head").replaceChildren();}
  function showTable(side,t){
    tables[side]=t;
    $(side+"NumberFormat").value="decimal-dot";$(side+"NumberFormat").disabled=!!books[side];
    for(const k of mapKeys)setOptions(side,k,t.header);
    const m=api.suggestMapping(t.header),mode=$(side+"Mode");
    if(!Array.from(mode.options).some(o=>o.value==="")){const empty=document.createElement("option");empty.value="";empty.textContent=L("请选择金额格式","Select amount format");mode.insertBefore(empty,mode.firstChild);}
    mode.value=m.mode;
    for(const k of mapKeys){const i=m[k.toLowerCase()];$(side+k).value=i>=0?String(i):"";}
    $(side+"Map").hidden=false;flip(side);
  }
  function load(side){
    epochs[side]++;resetSource(side);tables[side]=null;$(side+"Map").hidden=true;invalidate();
    try{showTable(side,api.parse($(side+"Text").value))}catch(e){$(side+"Status").textContent=e.message;invalidate()}
  }
  function selectHead(side){
    tables[side]=null;$(side+"Map").hidden=true;invalidate();
    try{const value=$(side+"Head").value;if(value==="")throw Error(L("请选择正确表头行，再确认栏位。","Select the correct header row, then verify its columns."));showTable(side,window.FXExcel.toTable(bookRows[side],Number(value)))}catch(e){$(side+"Status").textContent=e.message}
  }
  function chooseRows(side,headerless,preset=false){
    const rows=bookRows[side],value=$(side+"StartRow").value;
    try{
      if(!rows?.length)throw Error(L("当前工作表无有效资料","This worksheet has no populated records"));
      const row=Number(value||rows[0].line);if(!Number.isSafeInteger(row)||row<1)throw Error(L("请填写有效行号","Enter a valid original row number"));
      const i=rows.findIndex(r=>r.line>=row);
      if(i<0)throw Error(L("所选行之后没有资料","No populated records at or after the selected row"));
      if(!headerless&&rows[i].line!==row)throw Error(L("此行为空；请选实际表头行","This row is empty; select an actual header row"));
      const t=FXExcel.toTable(rows,i,{headerless});
      if(preset&&t.header.length<12)throw Error(L("手动明细预设需要至少 A–L 栏，请确认工作表","Manual ledger preset requires columns A–L; verify worksheet"));
      $(side+"Head").value=headerless?"":String(i);showTable(side,t);
      if(preset){$(side+"Mode").value="signed";for(const [k,v] of Object.entries({Ref:0,Person:4,Amount:7,Date:11,Time:"",Debit:"",Credit:""}))$(side+k).value=String(v);flip(side)}
    }catch(e){tables[side]=null;$(side+"Map").hidden=true;invalidate();$(side+"Status").textContent=e.message}
  }
  async function readSheet(side){
    const book=books[side];if(!book)return;
    const epoch=++epochs[side];bookRows[side]=null;tables[side]=null;$(side+"Map").hidden=true;$(side+"Head").replaceChildren();invalidate();
    $(side+"SheetInfo").textContent="";$(side+"StartRow").value="";$(side+"Status").textContent=L("正在读取 Excel 工作表…","Reading Excel worksheet…");
    try{
      const rows=await book.rows(Number($(side+"Sheet").value));if(epochs[side]!==epoch||books[side]!==book)return;
      $(side+"SheetInfo").textContent=book.sheets[Number($(side+"Sheet").value)].name+L(" · 非空行 "," · Populated rows ")+rows.length+(rows.length?L(" · 原始行 "," · Original rows ")+rows[0].line+"–"+rows.at(-1).line:"");$(side+"StartRow").value=rows[0]?.line??"";if(!rows.length)throw Error(L("所选工作表没有实际资料，请选择其他工作表。","Selected worksheet has no populated records. Choose another sheet."));
      bookRows[side]=rows;const candidates=[];const headerSelect=$(side+"Head"),empty=document.createElement("option");empty.value="";empty.textContent=L("请选择表头行","Select header row");headerSelect.append(empty);
      for(let i=0;i<Math.min(rows.length-1,50);i++){
        const row=rows[i],values=Array.from(row.cells,c=>String(c?.value??'').trim()),opt=document.createElement('option');
        opt.value=String(i);opt.textContent=L("第 ","Row ")+row.line;$(side+"Head").append(opt);
        const guessed=api.suggestMapping(values);if(api.mappingValid(values,guessed)){candidates.push(i);opt.textContent+=L("（识别到表头）"," (recognizable header)")}
      }
      $(side+"Head").value=candidates.length===1?String(candidates[0]):"";if(candidates.length===1)selectHead(side);else $(side+"Status").textContent=L("请选择正确表头行，或用无表头 / 手动明细查询。","Select the correct header row, or use no-header / manual ledger mode.");
    }catch(e){if(epochs[side]===epoch){$(side+"Status").textContent=L("读取失败：","Read failed: ")+e.message;invalidate()}}
  }
  function mapping(side){const index=k=>$(side+k).value===""?-1:Number($(side+k).value);return {numberFormat:$(side+"NumberFormat").value,mode:$(side+"Mode").value,ref:index("Ref"),amount:index("Amount"),debit:index("Debit"),credit:index("Credit"),person:index("Person"),date:index("Date"),time:index("Time")}}
  function wire(side){
    const tools=document.createElement("div");tools.className="mapping";
    const info=document.createElement("p");info.id=side+"SheetInfo";info.className="small";info.setAttribute("role","status");
    const labelRow=document.createElement("label"),start=document.createElement("input");start.id=side+"StartRow";start.type="number";start.min="1";start.max="1048576";start.inputMode="numeric";labelRow.htmlFor=start.id;labelRow.textContent=L("起始原始行号（表头或首笔交易）","Original start row number (header or first transaction)");
    tools.append(info,labelRow,start);
    for(const [id,title,headerless,preset] of [["UseHeader",L("使用此行作表头","Use this row as header"),false,false],["NoHeader",L("无表头：按 A、B、C 栏读取","No header: use columns A, B, C"),true,false],["ManualPreset",L("手动明细预设：A 编号 / E 姓名 / H 金额 / L 日期","Manual ledger preset: A ref / E name / H amount / L date"),true,true]]){
      const b=document.createElement("button");b.type="button";b.className="secondary";b.id=side+id;b.textContent=title;b.onclick=()=>chooseRows(side,headerless,preset);tools.append(b)
    }
    const hint=document.createElement("small");hint.textContent=L("预设仅在你点击时应用。仅显示所选栏；账号栏不会自动映射。请检查金额正负，选择首笔真实交易。","Preset applies only when you click. Only mapped columns are displayed; account number is not automatically mapped. Verify signed amounts and the first real transaction.");tools.append(hint);$(side+"Xlsx").append(tools);
    const optional=document.createElement("div");optional.className="mapping";
    for(const [key,title] of [["Person",L("姓名 / 选取来源原文（选填）","Person name / selected source text (optional)")],["Date",L("交易日期或日期时间原文（选填）","Transaction date or datetime, raw (optional)")],["Time",L("交易时间原文（选填）","Transaction time, raw (optional)")]]){
      const label=document.createElement("label"),select=document.createElement("select");label.htmlFor=select.id=side+key;label.textContent=title;optional.append(label,select);
    }
    const note=document.createElement("small");note.textContent=L("只保留选定栏的原文；不推测姓名、日期、时间或时区。Excel 日期数字编号按原值保存；公式或错误值留空。","Selected source text only; names, dates, times and time zones are not inferred. Excel numeric date serials stay as raw values; formulas/errors are blank.");optional.append(note);$(side+"Map").append(optional);
    $(side+"Read").onclick=()=>load(side);
    $(side+"Text").oninput=()=>{epochs[side]++;resetSource(side);tables[side]=null;$(side+"Map").hidden=true;$(side+"Status").textContent=L("内容已变更，请重新读取栏位。","Content changed. Read columns again.");invalidate()};
    $(side+"File").onchange=async()=>{
      const file=$(side+"File").files[0];if(!file)return;const epoch=++epochs[side];
      resetSource(side);tables[side]=null;$(side+"Text").value="";$(side+"Map").hidden=true;invalidate();
      const xlsx=/\.xlsx$/i.test(file.name);
      if(file.size>(xlsx?20*1024*1024:2000000)){$(side+"Status").textContent=L("文件超过 ","File exceeds ")+(xlsx?"20 MB":"2 MB")+L(" 限制。"," limit.");return}
      $(side+"Status").textContent=L("正在读取文件…","Reading file…");
      try{
        if(xlsx){
          const book=await window.FXExcel.open(new Uint8Array(await file.arrayBuffer()));
          if(epochs[side]!==epoch||$(side+"File").files[0]!==file)return;
          books[side]=book;const sheet=$(side+"Sheet");sheet.replaceChildren();book.sheets.forEach((s,i)=>{const o=document.createElement("option");o.value=String(i);o.textContent=s.name;sheet.append(o)});
          $(side+"Xlsx").hidden=false;await readSheet(side);
        }else{
          if(!/\.(csv|tsv|txt)$/i.test(file.name))throw Error(L("仅支持 XLSX、CSV 或 TSV","Only XLSX, CSV or TSV are supported."));
          const text=await file.text();if(epochs[side]!==epoch||$(side+"File").files[0]!==file)return;$(side+"Text").value=text;load(side);
        }
      }catch(e){if(epochs[side]===epoch)$(side+"Status").textContent=L("文件读取失败：","File read failed: ")+e.message}
    };
    $(side+"Sheet").onchange=()=>readSheet(side);$(side+"Head").onchange=()=>selectHead(side);
    for(const k of mapKeys)$(side+k).onchange=invalidate;
    $(side+"NumberFormat").onchange=invalidate;
    $(side+"Mode").onchange=()=>flip(side);
  }
  const ledger=document.createElement("section");ledger.className="run";ledger.id="ledgerLookup";ledger.hidden=true;
  ledger.innerHTML='<h2></h2><p class="notice"></p><label for="ledgerQuery"></label><input id="ledgerQuery" type="search" maxlength="160" autocomplete="off"><label for="ledgerAmount"></label><input id="ledgerAmount" inputmode="decimal" maxlength="22" autocomplete="off"><p id="ledgerStatus" class="small" role="status"></p><div class="tablewrap" tabindex="0"><table><thead><tr></tr></thead><tbody id="ledgerRows"></tbody></table></div><div class="pagination"><button id="ledgerPrevious" type="button"></button><span id="ledgerPage"></span><button id="ledgerNext" type="button"></button></div>';
  ledger.querySelector("h2").textContent=L("本机流水查询","Local ledger lookup");
  ledger.querySelector(".notice").textContent=L("仅查询平台/内部流水，毋须导入银行。以下不是已核实对账结果，不改变任何资料。日期时间显示原文；请确认币别。","Search platform/internal ledger without importing a bank file. These are not verified reconciliation results. Source data is unchanged; dates/times are raw values. Verify currency.");
  ledger.querySelector('label[for="ledgerQuery"]').textContent=L("交易编号、选定姓名、日期时间或原始行号","Reference, selected name, source date/time or row number");
  ledger.querySelector('label[for="ledgerAmount"]').textContent=L("精确带正负的金额（入金正、出款负）","Exact signed amount (positive incoming, negative outgoing)");
  for(const h of [L("原始行","Source row"),L("交易编号","Reference"),L("姓名 / 来源原文","Name / source text"),L("日期","Date"),L("时间","Time"),L("入金","Incoming"),L("出款","Outgoing"),L("状态","Status")]){const th=document.createElement("th");th.textContent=h;ledger.querySelector("thead tr").append(th)}
  $("sources").after(ledger);let ledgerPage=0;const ledgerSize=50;
  function renderLedger(){
    if(!tables.p||!api.mappingValid(tables.p.header,mapping("p"))){ledger.hidden=true;ledgerPage=0;$("ledgerRows").replaceChildren();return}
    ledger.hidden=false;let rows=[];const query=$("ledgerQuery").value.trim().toLowerCase(),amountText=$("ledgerAmount").value.trim();let amount=null,error="",warning="";
    try{const code=$("reportCurrency").value.trim().toUpperCase();let currency="";try{api.currencyCheck([{label:"Platform",table:tables.p}],code);currency=code}catch(e){warning=L("币别未核实：","Currency not verified: ")+e.message+" · "}if(amountText)amount=api.cents(amountText,mapping("p").numberFormat,currency);rows=api.normalize(tables.p,{...mapping("p"),currency}).filter(r=>(!query||[r.ref,r.person,r.date,r.time,r.row].some(x=>String(x??"").toLowerCase().includes(query)))&&(amount===null||r.amount===amount))}catch(e){error=e.message}
    const n=rows.length,totalPages=Math.max(1,Math.ceil(n/ledgerSize));ledgerPage=Math.min(ledgerPage,totalPages-1);$("ledgerRows").replaceChildren();
    for(const r of rows.slice(ledgerPage*ledgerSize,(ledgerPage+1)*ledgerSize)){const tr=document.createElement("tr");for(const v of [r.row,r.ref||"—",r.person||"—",r.date||"—",r.time||"—",r.amount==null?"—":api.format(r.amount>0n?r.amount:0n),r.amount==null?"—":api.format(r.amount<0n?-r.amount:0n),r.error||L("仅来源资料","Source only")]){const td=document.createElement("td");td.textContent=v;tr.append(td)}$("ledgerRows").append(tr)}
    $("ledgerStatus").textContent=error||warning+L("查到 ","Found ")+n+L(" / "," / ")+tables.p.rows.length+L(" 笔来源资料（未对账）"," source rows (not reconciled)");$("ledgerPage").textContent=(ledgerPage+1)+" / "+totalPages;$("ledgerPrevious").disabled=ledgerPage===0;$("ledgerNext").disabled=ledgerPage===totalPages-1;
  }
  $("ledgerPrevious").textContent=L("上一页","Previous");$("ledgerNext").textContent=L("下一页","Next");$("ledgerPrevious").onclick=()=>{ledgerPage--;renderLedger()};$("ledgerNext").onclick=()=>{ledgerPage++;renderLedger()};for(const id of ["ledgerQuery","ledgerAmount"])$(id).oninput=()=>{ledgerPage=0;renderLedger()};
  wire("p");wire("b");
  function bankLabel(side){
    const index=side==="b"?1:Number(side.slice(1)),name=$(side+"Name").value.trim().replace(/[\u0000-\u001f\u007f]/g,"").slice(0,40);
    return "Bank "+index+(name?" — "+name:"");
  }
  function updateBankCount(){$("bankCount").textContent=bankSides.length+L(" / 5 份银行来源"," / 5 bank sources");$("addBank").disabled=bankSides.length>=5;refreshTemplateControls()}
  function removeBank(side){
    epochs[side]++;resetSource(side);delete tables[side];$(side+"Card").remove();bankSides.splice(bankSides.indexOf(side),1);updateBankCount();invalidate();
  }
  function addBank(){
    if(bankSides.length>=5)return null;
    let n=2;while(bankSides.includes("b"+n))n++;const side="b"+n,card=bankTemplate.cloneNode(true);
    card.id=side+"Card";for(const x of card.querySelectorAll("[id]"))x.id=side+x.id.slice(1);for(const x of card.querySelectorAll("label[for]"))x.htmlFor=side+x.htmlFor.slice(1);
    card.querySelector("h2").textContent=L("银行流水 "+n+" / Bank "+n,"Bank "+n);const button=document.createElement("button");button.type="button";button.className="secondary";button.textContent=L("移除来源 ","Remove source ")+n;button.onclick=()=>removeBank(side);card.querySelector(".sectionhead").append(button);
    bankSides.push(side);tables[side]=null;books[side]=null;bookRows[side]=null;epochs[side]=(epochs[side]||0)+1;$("sources").append(card);wire(side);$(side+"Name").oninput=invalidate;updateBankCount();invalidate();return side;
  }
  function clearExtra(){for(const side of bankSides.slice(1))removeBank(side);$("bName").value="";}
  $("bName").oninput=invalidate;$("addBank").onclick=addBank;
  $("reportDate").onchange=invalidate;$("reportCurrency").oninput=invalidate;
  function renderSources(r){
    $("sourceRows").replaceChildren();
    for(const x of r.sources){const tr=document.createElement("tr");for(const value of [x.source,x.rows,x.excluded,api.format(x.credit),api.format(x.debit),api.format(x.net),x.matched,x.mismatch,x.missingPlatform]){const td=document.createElement("td");td.textContent=value;tr.append(td)}$("sourceRows").append(tr)}
    $("reportMeta").textContent=L("报告日期：","Report date: ")+(r.reportDate||L("未指定","Not set"))+L("；币别：","; currency: ")+(r.currency||L("未指定","Not set"))+L("；银行来源 ","; bank sources: ")+r.sources.length+L(" 份。",".")+(r.currencyCheck?" "+api.currencySummary(r.currencyCheck):"");
    $("saveDaily").disabled=!(r.reportDate&&r.currency);$("saveStatus").textContent=r.reportDate&&r.currency?L("可将此结果加入日汇总。同日期和币别将覆盖该组旧值。","Add this result to daily summaries. The same date and currency replace the existing entry."):L("填写日期及币别，然后重新对账以加入日汇总。","Enter a date and currency and reconcile again to add a daily summary.");
  }
  function renderHistory(){
    $("historyRows").replaceChildren();
    for(const x of history){const tr=document.createElement("tr");for(const value of [x.date,x.currency,x.bankCount,api.format(x.creditDelta),api.format(x.debitDelta),api.format(x.netDelta),x.exceptions,x.excluded]){const td=document.createElement("td");td.textContent=value;tr.append(td)}const td=document.createElement("td"),btn=document.createElement("button");btn.type="button";btn.textContent=L("移除","Remove");btn.setAttribute("aria-label",L("移除日汇总 ","Remove daily summary ")+x.date+" "+x.currency);btn.onclick=()=>{history=history.filter(h=>h!==x);renderHistory()};td.append(btn);tr.append(td);$("historyRows").append(tr)}
    $("historyStatus").textContent=history.length?L("已保留 ","Retained ")+history.length+L(" / 90 组日汇总（本次页面）。"," / 90 daily summaries (this session)."):L("尚无日汇总。","No daily summaries yet.");$("exportHistory").disabled=$("clearHistory").disabled=!history.length;if(insightDemo){insightDemo=false;$("insightFrom").value=$("insightTo").value=""}refreshInsights();
  }
  $("saveDaily").onclick=()=>{if(!result)return;try{history=api.saveSnapshot(history,api.dailySnapshot(result,result.reportDate,result.currency));renderHistory();$("saveStatus").textContent=L("已加入 / 更新日汇总：","Added / updated daily summary: ")+result.reportDate+" "+result.currency}catch(e){$("saveStatus").textContent=e.message}};
  $("clearHistory").onclick=()=>{history=[];renderHistory()};
  function nativeSave(blob,name){if(!window.FutureXNative?.postMessage)return false;if(blob.size>8*1024*1024){alert(L("导出文件超过 8 MiB，请缩小报表。","Export exceeds 8 MiB. Reduce report size."));return true;}const reader=new FileReader();reader.onload=()=>{const encoded=String(reader.result).split(",")[1];if(encoded)window.FutureXNative.postMessage(JSON.stringify({action:"saveFinance",name,base64:encoded}));};reader.onerror=()=>alert(L("导出读取失败","Export read failed."));reader.readAsDataURL(blob);return true;}
  function downloadText(text,file){if(nativeSave(new Blob([text],{type:'text/csv'}),file))return;const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  $("exportHistory").onclick=()=>{if(history.length)downloadText(api.exportHistory(history),"FUTURE-X-Daily-History.csv")};
  function insightRows(){return insightDemo?insights.preview():history}
  function updateInsightExports(){const disabled=insightDemo||!activeInsight?.days;$("insightExportCsv").disabled=disabled;$("insightExportXlsx").disabled=disabled||insightExportBusy}
  function refreshInsights(){
    const data=insightRows(),select=$("insightCurrency"),old=select.value,currencies=insights.currencies(data);select.replaceChildren();
    if(!currencies.length){const o=document.createElement("option");o.value="";o.textContent=L("尚无已记录币别","No recorded currencies");select.append(o)}
    for(const c of currencies){const o=document.createElement("option");o.value=c;o.textContent=c;select.append(o)}if(currencies.includes(old))select.value=old;
    $("insightPreview").textContent=insightDemo?L("返回实际日汇总","Return to actual daily summaries"):L("预览模拟趋势","Preview synthetic trends");$("insightDemoNotice").hidden=!insightDemo;renderInsights();
  }
  function renderInsights(){
    activeInsight=null;$("insightDisplay").hidden=true;$("insightChart").replaceChildren();updateInsightExports();
    const currency=$("insightCurrency").value,from=$("insightFrom").value,to=$("insightTo").value;
    if(!currency){$("insightStatus").textContent=L("先加入日汇总，或恢复加密保险库。也可预览模拟趋势。","Add daily summaries or restore the encrypted vault. You can also preview synthetic trends.");return}
    try{
      const a=insights.analyze(insightRows(),{currency,from,to}),t=a.total;
      if(!a.days){$("insightStatus").textContent=currency+L("：所选日期没有已保存记录。",": no saved records for selected dates.");return}
      activeInsight=a;$("insightStatus").textContent=(insightDemo?L("模拟资料｜","Synthetic data | "):"")+currency+"｜"+a.rows[0].date+L(" 至 "," to ")+a.latest.date+"｜"+a.days+L(" 个有记录日期"," recorded dates");
      const values={insightDays:a.days,insightNet:api.format(t.netDelta),insightCredit:api.format(t.creditDelta),insightDebit:api.format(t.debitDelta),insightAbsolute:api.format(t.absoluteNet),insightExceptions:t.exceptions,insightExcluded:t.excluded,insightOffset:t.offsetDays};
      for(const [id,value] of Object.entries(values))$(id).textContent=String(value);
      $("insightCompare").textContent=a.previous?L("最近记录 ","Latest record ")+a.latest.date+L(" 净差 "," net difference ")+api.format(a.latest.netDelta)+L("；前一有记录日期 ","; previous recorded date ")+a.previous.date+L(" 净差 "," net difference ")+api.format(a.previous.netDelta)+L("；变化 ","; change ")+(a.change>0n?"+":"")+api.format(a.change)+" "+currency+"。":L("仅有一日记录，暂无前一记录可比较。","Only one recorded date; nothing earlier to compare.");
      $("insightPeak").textContent=L("最大绝对日净差：","Largest absolute daily net difference: ")+a.peak.date+"，"+api.format(a.peak.netDelta)+" "+currency+L("（带符号）。净差为零但仍有异常："," (signed). Zero net difference with exceptions: ")+t.zeroNetExceptionDays+L(" 天。"," days.");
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
    $("insightScale").textContent=data.label+L("｜最大绝对值 "," | largest absolute value ")+(amount?api.format(data.max)+" "+activeInsight.currency:String(data.max))+L("；横条以此为满幅基准。","; bar scale uses this maximum.");
  }
  $("insightPreview").onclick=()=>{insightDemo=!insightDemo;$("insightFrom").value=$("insightTo").value="";$("insightMetric").value="netDelta";refreshInsights()};
  for(const id of ["insightCurrency","insightFrom","insightTo"])$(id).onchange=renderInsights;
  $("insightMetric").onchange=renderTrend;
  $("insightReset").onclick=()=>{$("insightFrom").value=$("insightTo").value="";renderInsights()};
  $("insightExportCsv").onclick=()=>{if(activeInsight?.days&&!insightDemo)downloadText(api.exportHistory(activeInsight.rows),"FUTURE-X-Filtered-Daily-History.csv")};
  $("insightExportXlsx").onclick=async()=>{if(!activeInsight?.days||insightDemo||insightExportBusy)return;insightExportBusy=true;updateInsightExports();try{const sheets=insights.workbook(activeInsight),bytes=await window.FXExcel.buildWorkbook(sheets);downloadBinary(bytes,"FUTURE-X-Management-Insights.xlsx")}catch(e){$("insightStatus").textContent=L("管理报表导出失败：","Management report export failed: ")+e.message}finally{insightExportBusy=false;updateInsightExports()}};
  refreshInsights();
  const VAULT_KEY="future-x-finance-vault-12-v1";
  function refreshTemplateControls(){
    const bank=$("templateBank"),sel=$("templateSelect"),oldBank=bank.value,oldTemplate=sel.value;
    bank.replaceChildren();for(const side of bankSides){const opt=document.createElement("option");opt.value=side;opt.textContent=side==="b"?"Bank 1":"Bank "+side.slice(1);bank.append(opt)}if(bankSides.includes(oldBank))bank.value=oldBank;
    sel.replaceChildren();if(!templates.length){const opt=document.createElement("option");opt.value="";opt.textContent=L("尚无模板","No templates yet");sel.append(opt)}
    for(const t of templates){const opt=document.createElement("option");opt.value=t.name;opt.textContent=t.name;sel.append(opt)}if(templates.some(t=>t.name===oldTemplate))sel.value=oldTemplate;
    $("applyTemplate").disabled=$("deleteTemplate").disabled=!templates.length;
  }
  $("saveTemplate").onclick=()=>{try{const side=$("templateBank").value;if(!tables[side])throw Error(L("请先读取银行流水并确认栏位","Read the bank records and verify mapping first."));const t=vault.makeTemplate($("templateName").value,tables[side],mapping(side));templates=vault.saveTemplate(templates,t);refreshTemplateControls();$("templateSelect").value=t.name;$("templateStatus").textContent=L("已保存 / 更新模板：","Saved / updated template: ")+t.name+L("（"," (")+templates.length+L(" / 30）。请保存加密保险库以长期保留。"," / 30). Save an encrypted archive to keep it.")}catch(e){$("templateStatus").textContent=e.message}};
  $("applyTemplate").onclick=()=>{try{const side=$("templateBank").value,t=templates.find(x=>x.name===$("templateSelect").value);if(!t||!tables[side])throw Error(L("请先选择模板及读取银行流水","Select a template and read bank records first."));const m=vault.applyTemplate(t,tables[side]);for(const [key,value] of Object.entries(m)){const field=key[0].toUpperCase()+key.slice(1);$(side+field).value=String(value)}flip(side);$("templateStatus").textContent=L("已套用：","Applied: ")+t.name+L("，请确认当前栏位后重新对账。",". Verify the columns and reconcile again.")}catch(e){$("templateStatus").textContent=e.message}};
  $("deleteTemplate").onclick=()=>{const name=$("templateSelect").value;templates=templates.filter(t=>t.name!==name);refreshTemplateControls();$("templateStatus").textContent=L("已从当前页面移除模板；若有旧加密存档，请重新保存以更新。","Template removed from this session; save again to update any existing encrypted archive.")};
  $("templateSelect").onchange=()=>{$("templateName").value=$("templateSelect").value};
  function storageRead(){try{return {ok:true,value:localStorage.getItem(VAULT_KEY)}}catch{return {ok:false,value:null}}}
  function refreshVaultControls(){
    // No stored password or cleartext. Reading checks only for the presence of ciphertext.
    const x=storageRead(),available=!!x.value;
    $("localVaultStatus").textContent=!x.ok?L("此浏览器不允许本机存储；仍可下载加密档案。","Local storage is unavailable. You can still download an encrypted file."):available?L("此浏览器有加密存档。解密须输入原密码。","An encrypted local archive exists. Enter its original password to decrypt."):L("此浏览器尚无加密存档。","No encrypted local archive exists yet.");
    for(const id of ["downloadVault","saveLocalVault","downloadEncryptedReport","openLocalVault","deleteLocalVault","openVaultFile"])$(id).disabled=vaultBusy;
    $("saveLocalVault").disabled=vaultBusy||!x.ok;$("downloadEncryptedReport").disabled=vaultBusy||!result;$("openLocalVault").disabled=$("deleteLocalVault").disabled=vaultBusy||!available;$("openVaultFile").disabled=vaultBusy||!$("vaultFile").files.length;
  }
  function takePassword(encrypting){
    const a=$("vaultPassword").value,b=$("vaultConfirm").value;$("vaultPassword").value="";$("vaultConfirm").value="";
    vault.checkPassword(a);if(encrypting&&a!==b)throw Error(L("两次密码不一致，请重新输入","Passwords do not match. Enter them again."));return a;
  }
  function downloadArchive(raw,name){if(nativeSave(new Blob([raw]),name))return;const url=URL.createObjectURL(new Blob([raw],{type:"application/octet-stream"})),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  function downloadBinary(bytes,name){if(nativeSave(new Blob([bytes]),name))return;const url=URL.createObjectURL(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  async function vaultOperation(message,fn){
    if(vaultBusy)return;vaultBusy=true;refreshVaultControls();$("vaultStatus").textContent=message;
    try{await fn()}catch(e){$("vaultStatus").textContent=e.message||L("保险库操作失败","Vault operation failed.")}finally{vaultBusy=false;refreshVaultControls()}
  }
  $("downloadVault").onclick=()=>vaultOperation(L("正在本机加密汇总及模板…","Encrypting summaries and templates locally…"),async()=>{const password=takePassword(true),raw=await vault.sealWorkspace(history,templates,password);downloadArchive(raw,"FUTURE-X-Workspace.fxvault");$("vaultStatus").textContent=L("已生成加密下载档。请妥善保管密码与档案。","Encrypted file created. Keep the file and password safe.")});
  $("saveLocalVault").onclick=()=>vaultOperation(L("正在加密本机存档…","Encrypting local archive…"),async()=>{const password=takePassword(true),before=storageRead().value;if(before&&!confirm(L("用当前汇总及模板覆盖旧浏览器密文？请先确认已有备份。","Replace the previous encrypted archive with current summaries and templates? Make sure you have a backup."))){ $("vaultStatus").textContent=L("已取消覆盖。","Replacement cancelled.");return; }const raw=await vault.sealWorkspace(history,templates,password);if(storageRead().value!==before)throw Error(L("浏览器存档在加密期间已变更，请重新确认后保存。","Local archive changed during encryption; confirm again before saving."));try{localStorage.setItem(VAULT_KEY,raw)}catch(e){throw Error(L("浏览器保存失败；请改为下载加密档案。","Local save failed; download the encrypted file instead."))} $("vaultStatus").textContent=L("已保存加密汇总及模板。建议另下载加密备份。","Encrypted summaries and templates saved. Download a separate backup as well.")});
  $("downloadEncryptedReport").onclick=()=>vaultOperation(L("正在生成并加密当前 Excel 报告…","Creating and encrypting the current Excel report…"),async()=>{if(!result)throw Error(L("请先完成对账","Run reconciliation first."));const password=takePassword(true),snapshot=result,bytes=await window.FXExcel.exportReport(snapshot);if(bytes.length>vault.MAX_REPORT)throw Error(L("完整 Excel 超过 3 MiB 加密档限制，请改为普通报告导出。","Excel report exceeds the 3 MiB encryption limit. Export an ordinary report instead."));const raw=await vault.sealReport(bytes,password);downloadArchive(raw,"FUTURE-X-Full-Report.fxreport");$("vaultStatus").textContent=L("已生成完整加密报告（.fxreport），可用本页及原密码解密为 Excel。","Encrypted full report (.fxreport) created. Use this workspace and original password to recover Excel.")});
  async function restoreArchive(raw,password,allowReport){
    const decoded=await vault.open(raw,password);
    if(decoded.kind==="report"){if(!allowReport)throw Error(L("此处只可恢复汇总及模板存档","Only summary and template archives can be restored here."));downloadBinary(decoded.bytes,"FUTURE-X-Recovered-Report.xlsx");$("vaultStatus").textContent=L("已恢复普通 Excel 下载。该文件不再加密，请妥善保护。","Unencrypted Excel file recovered. Protect it carefully.");return}
    if((history.length||templates.length)&&!confirm(L("以解密存档替换当前页面的日汇总及栏位模板？","Replace current daily summaries and mapping templates with the decrypted archive?"))){$("vaultStatus").textContent=L("已取消恢复。","Restore cancelled.");return}
    history=decoded.history;templates=decoded.templates;renderHistory();refreshTemplateControls();$("templateName").value="";$("templateStatus").textContent=L("已恢复 ","Restored ")+templates.length+L(" 个栏位模板。"," column templates.");$("vaultStatus").textContent=L("已恢复 ","Restored ")+history.length+L(" 组日汇总及 "," daily summaries and ")+templates.length+L(" 个模板。"," templates.")
  }
  $("openLocalVault").onclick=()=>vaultOperation(L("正在解密浏览器存档…","Decrypting local archive…"),async()=>{const password=takePassword(false),raw=storageRead().value;if(!raw)throw Error(L("未找到本机加密存档","No encrypted local archive found."));await restoreArchive(raw,password,false)});
  $("openVaultFile").onclick=()=>vaultOperation(L("正在本机解密所选文件…","Decrypting the selected file locally…"),async()=>{const password=takePassword(false),file=$("vaultFile").files[0];$("vaultFile").value="";if(!file||file.size>vault.MAX_ENVELOPE)throw Error(L("档案缺少或超过 8 MiB","File missing or exceeds 8 MiB."));await restoreArchive(await file.text(),password,true)});
  $("deleteLocalVault").onclick=()=>{if(!confirm(L("删除此浏览器的加密存档？已下载的备份不会删除。","Delete the local encrypted archive? Downloaded backups will remain.")))return;try{localStorage.removeItem(VAULT_KEY);$("vaultStatus").textContent=L("已删除浏览器密文；当前页面的汇总及模板仍保留。","Local encrypted archive deleted; current summaries and templates remain in this session.")}catch(e){$("vaultStatus").textContent=L("无法删除浏览器存档","Could not delete the local archive.")}refreshVaultControls()};
  $("vaultFile").onchange=refreshVaultControls;
  window.addEventListener("storage",e=>{if(e.key===VAULT_KEY||e.key===null)refreshVaultControls()});
  refreshTemplateControls();refreshVaultControls();
  function renderReview(){
    if(!result)return;
    result.review=api.buildReview(result,threshold,reviewed);const t=result.review.totals;
    for(const [id,n] of Object.entries({reviewHigh:t.high,reviewMedium:t.medium,reviewMatched:t.matched,reviewPending:t.pending}))$(id).textContent=String(n);
    $("reviewProgress").max=Math.max(1,t.pending+t.reviewed);$("reviewProgress").value=t.reviewed;
    $("reviewProgressLabel").textContent=L("已标记复核 ","Marked reviewed: ")+t.reviewed+" / "+(t.pending+t.reviewed)+L(" 组异常。"," exception groups.");
    $("reviewGross").textContent=L("可量化异常的绝对差额合计 ","Total absolute quantifiable differences: ")+api.format(t.absoluteDelta)+(result.currency?" "+result.currency:"")+L("；","; ")+t.unknown+L(" 组重复或无效记录无法量化。此合计可能包含双方缺少记录，不是损失金额。"," duplicate or invalid groups could not be quantified. This may include missing counterparts; it is not a loss amount.");
    $("thresholdStatus").textContent=L("当前门槛：","Current threshold: ")+api.format(threshold)+(result.currency?" "+result.currency:"")+L("；达到门槛的异常列为高优先。","; exceptions at or above it are high priority.");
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
    $("sourceFilter").replaceChildren();for(const [value,label] of [["all",L("所有来源","All sources")],["no-bank",L("没有银行对应记录","No matching bank record")],...result.sources.map(x=>[x.source,x.source])]){const opt=document.createElement("option");opt.value=value;opt.textContent=label;$("sourceFilter").append(opt)}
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
      const action=document.createElement("td");if(item.priority==="matched"){action.textContent=L("不适用","Not applicable")}else{const button=document.createElement("button");button.type="button";button.className="reviewAction";button.textContent=item.reviewed?L("撤销复核","Undo review"):L("标记已复核","Mark reviewed");button.setAttribute("aria-label",button.textContent+" "+(x.ref||L("记录 ","Row ")+(item.index+1)));button.onclick=()=>{
        if(!result)return;if(reviewed.has(item.index))reviewed.delete(item.index);else reviewed.add(item.index);
        $("reviewFeedback").textContent=(reviewed.has(item.index)?L("已标记复核：","Marked reviewed: "):L("已撤销复核：","Review undone: "))+(x.ref||L("记录 ","Row ")+(item.index+1))+L("。交易对账状态不变。",". Reconciliation status is unchanged.");renderReview();renderRows();
      };action.append(button)}tr.append(action);for(const group of [x.p,x.b]){const td=document.createElement("td");for(const r of group.slice(0,20)){const line=document.createElement("div");line.textContent=api.sourceLocation(r)+": "+(r.person||L("姓名未提供","Name not provided"))+" | "+(r.date||L("日期未提供","Date not provided"))+" | "+(r.time||L("时间未提供","Time not provided"))+" | "+(r.amount==null?L("金额待核实","Amount unavailable"):r.amount>0n?L("入金 ","Incoming ")+api.format(r.amount):r.amount<0n?L("出款 ","Outgoing ")+api.format(-r.amount):"0.00");td.append(line)}if(!group.length)td.textContent="—";if(group.length>20){const more=document.createElement("small");more.textContent=L("其余请见逐笔 CSV / Excel","More rows in source CSV / Excel");td.append(more)}tr.append(td)}f.append(tr);
    }
    $("rows").append(f);
    $("rowCount").textContent=error||(arr.length?L("显示 ","Showing ")+(start+1)+"–"+(start+visible.length)+" / "+arr.length+L(" 组筛选记录。"," filtered groups."):L("没有符合条件的记录。","No matching records."));
    $("pageStatus").textContent=(page+1)+" / "+totalPages;$("previousPage").disabled=page===0;$("nextPage").disabled=page>=totalPages-1;$("exportFiltered").disabled=!arr.length;
  }
  for(const id of ["filter","priorityFilter","sourceFilter","reviewFilter","sortFilter"])$(id).onchange=()=>{page=0;renderRows()};
  for(const id of ["searchQuery","searchAmount"])$(id).oninput=()=>{page=0;renderRows()};
  $("resetFilters").onclick=()=>{resetFilters();renderRows()};
  $("previousPage").onclick=()=>{page--;renderRows()};$("nextPage").onclick=()=>{page++;renderRows()};
  $("showHigh").onclick=()=>{resetFilters();$("priorityFilter").value="high";renderRows();$("searchTitle").scrollIntoView({block:"start"})};
  $("applyThreshold").onclick=()=>{if(!result)return;try{const n=api.cents($("reviewThreshold").value);if(n<0n)throw Error(L("门槛须为非负金额","Threshold must be nonnegative."));threshold=n;$("reviewThreshold").value=api.format(n);page=0;renderReview();renderRows()}catch(e){$("thresholdStatus").textContent=e.message+L("；仍使用 ","; still using ")+api.format(threshold)+"。"}};
  $("exportFiltered").onclick=()=>{if(result&&filteredItems.length)downloadText(api.exportReviewCSV(result.review,filteredItems,result),"FUTURE-X-Filtered-Review.csv")};
  function renderAudit(r){
    const a=r.audit,t=a.totals,v=api.format;
    const nums={pCreditTotal:t.platform.credit,bCreditTotal:t.bank.credit,creditDelta:a.creditDelta,pDebitTotal:t.platform.debit,bDebitTotal:t.bank.debit,debitDelta:a.debitDelta,pNet:r.pTotal,bNet:r.bTotal,auditNetDelta:a.netDelta};
    for(const [id,n] of Object.entries(nums)){$(id).textContent=v(n);$(id).dataset.alert=String(id.toLowerCase().includes("delta")&&n!==0n)}
    $("directionCount").textContent=L("平台：入金 ","Platform: credit ")+t.platform.creditCount+L(" 笔、出款 "," rows, debit ")+t.platform.debitCount+L(" 笔、零金额 "," rows, zero ")+t.platform.zeroCount+L(" 笔；银行：入金 "," rows; bank: credit ")+t.bank.creditCount+L(" 笔、出款 "," rows, debit ")+t.bank.debitCount+L(" 笔、零金额 "," rows, zero ")+t.bank.zeroCount+L(" 笔。"," rows.");
    $("offsetWarning").hidden=!a.offsetWarning;$("offsetWarning").textContent=a.offsetWarning?L("注意：净额差额为零，但入金与出款仍各有差异，可能互相抵消。请分别复核。","Caution: net difference is zero, but credit and debit differences may offset each other. Review both separately."):"";
    $("candidateSummary").textContent=L("单一对单一候选 ","One-to-one candidates: ")+a.unique+L(" 组；多笔同金额、无法确认唯一配对 "," groups; ambiguous same-amount candidates: ")+a.ambiguous+L(" 组。"," groups.");
    $("candidateRows").replaceChildren();
    const summarize=xs=>xs.slice(0,12).map(x=>x.ref+" ("+(x.source?x.source+" / ":"")+L("行 ","row ")+x.row+")").join("；")+(xs.length>12?L("；另 ","; plus ")+(xs.length-12)+L(" 笔"," rows"):"");
    for(const g of a.candidates.slice(0,100)){const tr=document.createElement("tr");for(const value of [v(g.amount),summarize(g.platform),summarize(g.bank),g.kind==="unique"?L("单一候选；需核实","Single candidate; verify manually."):L("多笔同金额；无法唯一配对","Multiple same-amount rows; no unique match.")]){const td=document.createElement("td");td.textContent=value;tr.append(td)}$("candidateRows").append(tr)}
    $("candidateLimit").textContent=a.candidates.length?L("显示 ","Showing ")+Math.min(a.candidates.length,100)+" / "+a.candidates.length+L(" 组；完整候选清单在 Excel 的 Candidates 工作表。"," groups; the Excel Candidates sheet contains the full list."):L("没有符合条件的候选配对。","No eligible candidates.");
  }
  function renderSettlement(r){
    const checks=api.settlementChecks(r);r.settlementChecks=checks;
    $("settlementSummary").textContent=L("淨額相同待核實 ","Equal net, verify manually: ")+checks.exact+L(" 組；批次差額 "," groups; batch differences: ")+checks.differences+L(" 組。原本重複及排除狀態維持不變。"," groups. Original duplicate and exclusion status is unchanged.");
    $("settlementRows").replaceChildren();
    for(const x of checks.groups.slice(0,100)){
      const tr=document.createElement("tr");
      for(const v of [x.ref,x.p.length,x.b.length,api.format(x.platformNet),api.format(x.bankNet),api.format(x.delta),x.kind==="candidate"?L("待核實，非已匹配","Verify manually, not matched"):L("差額待核實","Difference to verify")]){const td=document.createElement("td");td.textContent=v;tr.append(td)}
      $("settlementRows").append(tr);
    }
    $("settlementPanel").open=batchDemo;batchDemo=false;
    $("settlementLimit").textContent=checks.groups.length?L("顯示 ","Showing ")+Math.min(checks.groups.length,100)+" / "+checks.groups.length+L(" 組；CSV 包含完整清單及來源行號。"," groups; CSV includes the full list and source rows."):L("沒有符合檢查條件的批次；其他重複或無效資料仍須人工核實。","No eligible batches. Other duplicate or invalid records still need manual verification.");
    $("exportSettlement").disabled=!checks.groups.length;
  }
  $("exportSettlement").onclick=()=>{if(result?.settlementChecks?.groups.length)downloadText(api.exportSettlementCSV(result.settlementChecks,result),"FUTURE-X-Settlement-Review.csv")};
  $("compare").onclick=()=>{
    if(!ready())return;
    invalidate();
    try{
      const date=$("reportDate").value,currency=$("reportCurrency").value.trim().toUpperCase();
      const check=api.currencyCheck([{label:"Platform",table:tables.p},...bankSides.map(side=>({label:bankLabel(side),table:tables[side]}))],currency);
      if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error(L("请选择有效日期","Select a valid date."));
      const bank=api.combineBanks(bankSides.map(side=>({label:bankLabel(side),rows:api.normalize(tables[side],{...mapping(side),currency})})));
      result=api.reconcile(api.normalize(tables.p,{...mapping("p"),currency}),bank);result.reportDate=date;result.currency=currency;result.currencyCheck=check;
      $("currencyStatus").textContent=currency?currency+L("｜允許 "," | allowed minor digits: ")+check.minorUnits+L(" 位小數；已核實欄位 ","; checked sources: ")+check.verified.length+L(" 份，無幣別欄 ","; sources without currency column: ")+check.unlabelled.length+L(" 份（須自行核實）。無匯率換算。"," (verify manually). No FX conversion."):L("未指定幣別：僅數值核對，不可視為已完成單一幣別財務對帳。","Currency not specified: numeric comparison only, not verified single-currency reconciliation.");
      const r=result;
      $("pTotal").textContent=api.format(r.pTotal);$("bTotal").textContent=api.format(r.bTotal);$("delta").textContent=api.format(r.delta);
      $("counts").replaceChildren();
      for(const [k,n] of Object.entries(r.counts)){const art=document.createElement("article"),span=document.createElement("span"),strong=document.createElement("strong");span.textContent=api.labels[k];strong.textContent=String(n);art.append(span,strong);$("counts").append(art)}
      $("reportNotice").textContent=L("平台 ","Platform: ")+r.platformRows+L(" 笔、银行 "," rows, bank: ")+r.bankRows+L(" 笔；排除平台 "," rows; excluded platform: ")+r.excludedP+L(" 笔、银行 "," rows, bank: ")+r.excludedB+L(" 笔（重复或无效）。"," rows (duplicate or invalid). ")+(r.excludedP+r.excludedB?L("净金额仅包含可比记录，非全部流水总额。","Net amounts include comparable rows only, not all transactions."):L("净金额包含所有有效单笔记录。","Net amounts include all valid individual records."));
      renderAudit(r);renderSources(r);renderSettlement(r);setupReview();
      $("report").hidden=false;renderRows();refreshVaultControls();status(L("对账完成；请复核异常和排除记录。","Reconciliation complete. Review exceptions and excluded rows."));
    }catch(e){result=null;$("report").hidden=true;refreshVaultControls();status(e.message);}
  };
  $("demo").onclick=()=>{
    clearExtra();$("reportDate").value="";$("reportCurrency").value="";
    epochs.p++;epochs.b++;$("pFile").value="";$("bFile").value="";
    $("pText").value="Reference,Amount\nA001,1000.00\nA002,100.00\nA003,50.00\nD001,10.00\nD001,12.00\nI001,abc";
    $("bText").value="Reference,Amount\nA001,1000.00\nA002,100.89\nB001,5.00\nD001,10.00\nI001,1.00";
    load("p");load("b");status(L("已载入模拟资料（A002 差额 0.89）。按开始对账体验。","Sample loaded (A002 difference 0.89). Run reconciliation."));
  };
  $("auditDemo").onclick=()=>{
    clearExtra();$("reportDate").value="";$("reportCurrency").value="";
    epochs.p++;epochs.b++;$("pFile").value="";$("bFile").value="";
    $("pText").value="Reference,Amount\nA001,100\nA002,-20\nP300,50\nP400,-10\nPAMB1,7\nPAMB2,7";
    $("bText").value="Reference,Amount\nA001,110\nA002,-30\nB300,50\nB400,-10\nBAMB1,7\nBAMB2,7";
    load("p");load("b");status(L("模拟：净额差异为零，入金与出款各差 10.00，并含候选配对。","Sample: net difference is zero; credit and debit differ by 10.00 each, with candidate matches."));
  };
  $("multiDemo").onclick=()=>{
    clearExtra();const side=addBank();$("bName").value="Demo A";$(side+"Name").value="Demo B";$("reportDate").value="2026-12-31";$("reportCurrency").value="MYR";
    for(const x of ["p",...bankSides]){$(x+"File").value="";}
    $("pText").value="Reference,Amount\nA,100.00\nB,-25.00\nC,50.00\nD,10.00";
    $("bText").value="Reference,Amount\nA,100.89\nD,10.00";
    $(side+"Text").value="Reference,Debit,Credit\nB,25.00,\nC,,50.00\nD,,10.00";
    for(const x of ["p",...bankSides])load(x);status(L("多银行模拟：A 差额 0.89，D 跨来源重复；按开始对账。","Multi-bank sample: A differs by 0.89; D is duplicated across sources. Run reconciliation."));
  };
  $("settlementDemo").onclick=()=>{
    clearExtra();$("bName").value="Sample Bank";$("reportDate").value="2027-01-01";$("reportCurrency").value="MYR";
    for(const x of ["p","b"])$(x+"File").value="";
    $("pText").value="Reference,Amount,Type\nBATCH-01,100,Sale\nBATCH-01,50,Sale\nBATCH-01,-3.11,Fee\nBATCH-01,-10,Refund\nBATCH-02,100,Sale\nBATCH-02,-10,Refund";
    $("bText").value="Reference,Amount\nBATCH-01,136.89\nBATCH-02,89.11";
    load("p");load("b");batchDemo=true;$("compare").click();$("settlementTitle").scrollIntoView({block:"start"});
  };
  $("clear").onclick=()=>{clearExtra();$("reportDate").value="";$("reportCurrency").value="";for(const side of ["p","b"]){epochs[side]++;resetSource(side);tables[side]=null;$(side+"Text").value="";$(side+"File").value="";$(side+"Map").hidden=true;$(side+"Status").textContent=L("等待资料","Waiting for data")}invalidate()};
  const groupHeader=$("rows").parentElement.querySelector("thead tr");for(const title of [L("平台逐笔姓名 / 日期时间 / 进出金额","Platform names / date & time / directions"),L("银行逐笔姓名 / 日期时间 / 进出金额","Bank names / date & time / directions")]){const th=document.createElement("th");th.textContent=title;groupHeader.append(th)}
  const sourceButton=document.createElement("button");sourceButton.type="button";sourceButton.id="exportSource";sourceButton.textContent=L("导出逐笔交易 CSV","Export individual transactions CSV");$("export").after(sourceButton);sourceButton.onclick=()=>{if(result)downloadText(api.exportSourceCSV(result),"FUTURE-X-Source-Transactions.csv")};
  $("exportXlsx").onclick=async()=>{if(!result)return;const snapshot=result;$("exportXlsx").disabled=true;try{const data=await window.FXExcel.exportReport(snapshot);if(result!==snapshot)return;if(nativeSave(new Blob([data]),"FUTURE-X-Reconciliation.xlsx"))return;const url=URL.createObjectURL(new Blob([data],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})),a=document.createElement("a");a.href=url;a.download="FUTURE-X-Reconciliation.xlsx";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){status(L("Excel 导出失败：","Excel export failed: ")+e.message)}finally{$("exportXlsx").disabled=false}};
  $("export").onclick=()=>{if(!result)return;const blob=new Blob([api.exportCSV(result)],{type:"text/csv;charset=utf-8"});if(nativeSave(blob,"FUTURE-X-Reconciliation.csv"))return;const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="FUTURE-X-Reconciliation.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
})();

