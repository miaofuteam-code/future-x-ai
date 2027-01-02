/* FUTURE X dual-ledger reconciliation. Pure local logic, exact integer cents. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;else root.FXDual=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const L=(zh,en)=>typeof document!=="undefined"&&document.documentElement.lang==="en"?en:zh;
  const LIMIT=2000000,ROWS=10000,COLS=128;
  const ERR={match:L("一致 / Matched","Matched"),difference:L("金额差异 / Amount mismatch","Amount mismatch"),missingBank:L("银行缺少 / Missing in bank","Missing in bank"),missingPlatform:L("平台缺少 / Missing in platform","Missing in platform"),duplicate:L("重复编号 / Duplicate reference","Duplicate reference"),invalid:L("无效记录 / Invalid record","Invalid record")};
  function detect(text){
    const counts={",":0,"\t":0,";":0};let quoted=false;
    for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){i++;continue}quoted=!quoted;continue}
      if(!quoted){if(c==="\n"||c==="\r")break;if(c in counts)counts[c]++}}
    if(counts["\t"]>0)return "\t";
    return counts[";"]>counts[","]?";":",";
  }
  function parse(raw){
    if(typeof raw!=="string"||raw.length>LIMIT)throw Error(L("文件超过 2 MB 文本限制 / Text is too large","Text is too large"));
    const text=raw.replace(/^\uFEFF/,"");if(text.includes("\uFFFD"))throw Error(L("请以 UTF-8 保存文件 / Invalid UTF-8 text","Invalid UTF-8 text"));
    const delim=detect(text.trimStart());let all=[],row=[],field="",quoted=false,closed=false;
    const endField=()=>{row.push(field);if(row.length>COLS)throw Error(L("最多 128 列 / Too many columns","Too many columns"));field="";closed=false};
    const endRow=()=>{endField();all.push(row);row=[];if(all.length>ROWS+1)throw Error(L("最多 10,000 笔资料 / Too many rows","Too many rows"))};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
      if(c===delim){endField();continue}
      if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;endRow();continue}
      if(closed)throw Error(L("CSV 引号格式错误 / Invalid character after closing quote","Invalid character after closing quote"));
      if(c==='"'){if(field.length!==0)throw Error(L("CSV 引号格式错误 / Invalid quote","Invalid quote"));quoted=true}else field+=c;
    }
    if(quoted)throw Error(L("CSV 引号未关闭 / Unclosed quote","Unclosed quote"));
    if(field.length||row.length||closed)endRow();
    const kept=all.map((cells,i)=>({cells,row:i+1})).filter(x=>x.cells.some(v=>v.trim()!==""));
    if(!kept.length||kept[0].cells.length<2)throw Error(L("需要标题及至少两个栏位 / Header with at least two columns required","Header with at least two columns required"));
    const header=kept.shift().cells.map((x,i)=>x.trim()||("Column "+(i+1)));
    if(!kept.length)throw Error(L("没有交易记录 / No transaction rows","No transaction rows"));
    return {header,rows:kept};
  }
  // Selected market codes, verified against the SIX ISO 4217 List One (2026-09-17).
  // All amounts remain exact hundredths of the major unit for backward-compatible archives.
  // Zero-decimal currencies must have no nonzero fractional part. 3+ decimal currencies are unsupported.
  const CURRENCIES=Object.freeze({MYR:2,SGD:2,THB:2,VND:0,IDR:2,PHP:2,KHR:2,LAK:2,MMK:2,BND:2,USD:2,GBP:2,EUR:2,HKD:2,CNY:2,JPY:0,KRW:0,TWD:2,INR:2,AUD:2,NZD:2,CAD:2});
  const currencyHeader=x=>String(x).trim().normalize("NFKC").toLowerCase().replace(/[ _-]+/g,"");
  const currencyHeaders=new Set(["currency","currencycode","ccy","currencyiso","transactioncurrency","settlementcurrency","paymentcurrency","币别","幣別","币种","幣種","货币","貨幣","matawang","matauang","tiềntệ","สกุลเงิน"]);
  const knownCurrency=x=>typeof x==="string"&&Object.hasOwn(CURRENCIES,x);
  function currencyCheck(sources,code=""){
    if(code&&!knownCurrency(code))throw Error(L("暫不支援此幣別 / Unsupported currency: ","Unsupported currency: ")+code);
    const verified=[],unlabelled=[];
    for(const {label,table} of sources){
      const ix=table.header.map((x,i)=>currencyHeaders.has(currencyHeader(x))?i:-1).filter(i=>i>=0);
      if(!ix.length){unlabelled.push(label);continue}
      if(ix.length!==1)throw Error(label+L(": 多個幣別欄，請只保留對應金額的幣別欄 / Multiple currency columns",": Multiple currency columns"));
      if(!code)throw Error(label+L(": 已偵測幣別欄，請先指定單一報告幣別 / Select report currency first",": Select report currency first"));
      for(const row of table.rows){
        const actual=String(row.cells[ix[0]]??"").trim().toUpperCase();
        if(row.invalidCols?.includes(ix[0])||!knownCurrency(actual)||actual!==code)
          throw Error(label+L(" 行 "," row ")+row.row+L(": 幣別不一致、缺少或無效；須分幣別處理 / Mixed, missing or invalid currency",": Mixed, missing or invalid currency"));
      }
      verified.push(label);
    }
    return {currency:code,verified,unlabelled,minorUnits:code?CURRENCIES[code]:null};
  }
  function currencySummary(check){
    if(!check.currency)return "Currency not specified: numeric comparison only; verify currencies manually.";
    return check.currency+" | "+check.verified.length+" source(s) checked; "+check.unlabelled.length+" source(s) without recognised currency column (user must verify). No FX.";
  }
  function cents(value,numberFormat="decimal-dot",currency=""){
    let s=String(value??"").trim(),neg=false;
    if(s.startsWith("(")&&s.endsWith(")")){neg=true;s=s.slice(1,-1)}
    else if(s[0]==="-"||s[0]==="+"){neg=s[0]==="-";s=s.slice(1)}
    if(numberFormat==="decimal-comma"){
      if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(s))throw Error(L("金額格式錯誤 / Invalid decimal-comma amount","Invalid decimal-comma amount"));
      s=s.replaceAll(".","").replace(",",".");
    }else if(numberFormat!=="decimal-dot")throw Error("Unknown number format");
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))throw Error(L("金额格式不正确 / Invalid amount","Invalid amount"));
    const [a,b=""]=s.replaceAll(",","").split(".");if(a.length>15)throw Error(L("金额过大 / Amount too large","Amount too large"));
    if(currency&&!knownCurrency(currency))throw Error("Unsupported currency");
    if(currency&&CURRENCIES[currency]===0&&/[1-9]/.test(b))throw Error(currency+L(" 不允許非零小數金額 / Nonzero fractional amount not allowed"," Nonzero fractional amount not allowed"));
    const n=BigInt(a)*100n+BigInt(b.padEnd(2,"0"));return neg?-n:n;
  }
  function format(n){if(n===null||n===undefined)return "";const neg=n<0n;if(neg)n=-n;return (neg?"-":"")+(n/100n).toString()+"."+(n%100n).toString().padStart(2,"0")}
  // Header suggestions are exact aliases, never positional fallbacks or first-match guesses.
  const mappingHeader=x=>String(x??"").normalize("NFKC").trim().toLowerCase().replace(/[\s_.\-/()#]+/g,"");
  const MAPPING_ALIASES=Object.fromEntries(Object.entries({
    person:["name","person","person name","customer name","payer name","payee name","sender","sender name","recipient","recipient name","beneficiary","beneficiary name","counterparty","counterparty name","account holder name","姓名","名字","付款人","收款人","付款人姓名","收款人姓名","汇款人","匯款人","交易对手","交易對手","nama","nama pelanggan","nama pengirim","nama penerima"],
    date:["date","transaction date","transaction datetime","transaction date time","datetime","date time","posting date","payment date","交易日期","交易时间","交易時間","交易日期时间","交易日期時間","日期","付款日期","tarikh","tarikh transaksi"],
    time:["time","transaction clock time","payment time","posting time","时间","時間","时刻","時刻","masa","masa transaksi"],
    ref:["reference","ref","reference no","reference number","bank reference","bank ref","bank reference no","transaction reference","transaction ref","transaction reference no","transaction id","transaction no","transaction number","order id","order no","order number","payment reference","payment ref","payment id","bank transaction id","merchant order no","id","编号","編號","订单号","訂單號","流水号","流水號","交易编号","交易編號","交易序號","交易序号","参考编号","參考編號","交易参考编号","交易參考編號","转账编号","轉帳編號","付款编号","付款編號","rujukan","no rujukan","nombor rujukan","id transaksi"],
    amount:["signed amount","amount","transaction amount","net amount","total","金额","金額","交易金额","交易金額","净额","淨額","amaun","jumlah","amaun transaksi","jumlah transaksi"],
    debit:["debit","debit amount","amount debit","withdrawal","withdrawal amount","出款","支出","借方","借方金额","借方金額","出款金额","出款金額","amaun debit","jumlah debit","wang keluar"],
    credit:["credit","credit amount","amount credit","deposit","deposit amount","入金","收入","贷方","貸方","贷方金额","貸方金額","入金金额","入金金額","kredit","amaun kredit","jumlah kredit","wang masuk"]
  }).map(([key,aliases])=>[key,new Set(aliases.map(mappingHeader))]));
  function suggestMapping(header) {
    const normalized=header.map(mappingHeader), candidates={};
    for(const [key,words] of Object.entries(MAPPING_ALIASES))candidates[key]=normalized.map((name,i)=>words.has(name)?i:-1).filter(i=>i>=0);
    const unique=key=>candidates[key].length===1?candidates[key][0]:-1;
    const splitSeen=candidates.debit.length>0||candidates.credit.length>0, signedSeen=candidates.amount.length>0;
    // More than one plausible amount format requires manual selection.
    const mode=splitSeen&&signedSeen?"":splitSeen?"split":"signed";
    return {mode,ref:unique("ref"),amount:unique("amount"),debit:unique("debit"),credit:unique("credit"),person:unique("person"),date:unique("date"),time:unique("time")};
  }
  function mappingValid(header,map){
    const validIndex=i=>Number.isInteger(i)&&i>=0&&i<header.length;
    const indices=map.mode==="split"?[map.ref,map.debit,map.credit]:[map.ref,map.amount];
    const optional=["person","date","time"].map(k=>map[k]??-1).filter(i=>i!==-1);const all=[...indices,...optional];return (map.mode==="split"||map.mode==="signed")&&all.every(validIndex)&&new Set(all).size===all.length;
  }
  function normalize(table,map){
    const indices=map.mode==="split"?[map.ref,map.debit,map.credit]:[map.ref,map.amount];
    if(!mappingValid(table.header,map))throw Error(L("请选取不同的正确栏位 / Map distinct columns","Map distinct columns"));
    return table.rows.map(({cells,row,invalidCols=[],unsafeRefCols=[]})=>{
      let raw=(cells[map.ref]??"").trim();let ref=raw.length>0&&raw.length<=128&&!/[\u0000-\u001f\u007f]/.test(raw)?raw:"";
      const sourceText=k=>Number.isInteger(map[k])&&map[k]>=0&&!invalidCols.includes(map[k])?String(cells[map[k]]??""):"";
      const precisionUnsafe=unsafeRefCols.includes(map.ref);if(precisionUnsafe)ref="";const out={ref,row,amount:null,error:""};for(const k of ["person","date","time"])if(Number.isInteger(map[k])&&map[k]>=0)out[k]=sourceText(k);
      try{
        if(precisionUnsafe)throw Error(L("Excel 编号为可能丢失精度的数字；请从原始系统重新导出文本编号","Excel numeric reference may have lost precision; export original references as text"));if(!ref)throw Error(L("缺少或无效编号 / Missing or invalid reference","Missing or invalid reference"));
        if(cells.length!==table.header.length)throw Error(L("栏位数不符 / Column count mismatch","Column count mismatch"));
        if(indices.some(i=>invalidCols.includes(i)))throw Error(L("选取栏位包含公式或 Excel 错误，请转换为数值 / Formula or Excel error in selected columns","Formula or Excel error in selected columns"));
        if(map.mode==="split"){
          const d=cells[map.debit].trim(),c=cells[map.credit].trim();
          if(!d&&!c)throw Error(L("借贷金额皆空白 / Both amounts blank","Both amounts blank"));
          const debit=d?cents(d,map.numberFormat,map.currency):0n,credit=c?cents(c,map.numberFormat,map.currency):0n;
          if(debit<0n||credit<0n||(debit!==0n&&credit!==0n))throw Error(L("借贷须为非负且仅一边有金额 / Invalid debit-credit pair","Invalid debit-credit pair"));
          out.amount=credit-debit;
        }else out.amount=cents(cells[map.amount],map.numberFormat,map.currency);
      }catch(err){out.error=err.message}
      return out;
    });
  }
  // Directional figures use only the same valid unique-reference groups as the net totals.
  function audit(entries){
    const totals={platform:{credit:0n,debit:0n,creditCount:0,debitCount:0,zeroCount:0},bank:{credit:0n,debit:0n,creditCount:0,debitCount:0,zeroCount:0}};
    const add=(side,n)=>{if(n===null||n===undefined)return;if(n>0n){totals[side].credit+=n;totals[side].creditCount++}else if(n<0n){totals[side].debit-=n;totals[side].debitCount++}else totals[side].zeroCount++};
    const groups=new Map();
    for(const x of entries){
      if(x.kind==="duplicate"||x.kind==="invalid")continue;
      add("platform",x.pAmount);add("bank",x.bAmount);
      // Amount equality alone is not proof of identity; include only clean one-sided references.
      const side=x.kind==="missingBank"?"platform":x.kind==="missingPlatform"?"bank":null;
      const amount=side==="platform"?x.pAmount:side==="bank"?x.bAmount:null;
      if(!side||amount===null||amount===0n)continue;
      const key=amount.toString();if(!groups.has(key))groups.set(key,{amount,platform:[],bank:[]});
      const row=(side==="platform"?x.p:x.b)[0];groups.get(key)[side].push({ref:x.ref,row:row.row,source:row.source||""});
    }
    const candidates=Array.from(groups.values()).filter(g=>g.platform.length&&g.bank.length).map(g=>({...g,kind:g.platform.length===1&&g.bank.length===1?"unique":"ambiguous"}));
    candidates.sort((a,b)=>a.kind!==b.kind?(a.kind==="unique"?-1:1):a.amount===b.amount?0:a.amount>b.amount?-1:1);
    const creditDelta=totals.bank.credit-totals.platform.credit,debitDelta=totals.bank.debit-totals.platform.debit;
    const netDelta=creditDelta-debitDelta;
    return {totals,creditDelta,debitDelta,netDelta,offsetWarning:netDelta===0n&&(creditDelta!==0n||debitDelta!==0n),
      candidates,unique:candidates.filter(x=>x.kind==="unique").length,ambiguous:candidates.filter(x=>x.kind==="ambiguous").length};
  }
  // Merge independently normalized sources without rewriting reference IDs or discarding duplicates.
  function combineBanks(sources){
    if(!Array.isArray(sources)||!sources.length||sources.length>5)throw Error(L("银行来源须为 1 至 5 份 / Select 1–5 sources","Select 1–5 sources"));
    let count=0;const seen=new Set();
    for(const s of sources){if(typeof s.label!=="string"||!s.label.trim()||s.label.length>80||seen.has(s.label)||!Array.isArray(s.rows)||!s.rows.length)throw Error(L("银行来源名称或记录无效 / Invalid bank source","Invalid bank source"));seen.add(s.label);count+=s.rows.length;}
    if(count>ROWS)throw Error(L("银行合计最多 10,000 笔 / Combined bank limit is 10,000 rows","Combined bank limit is 10,000 rows"));
    return sources.flatMap(s=>s.rows.map(x=>({...x,source:s.label})));
  }
  function bankSources(entries){
    const sources=new Map();
    for(const e of entries)for(const row of e.b){
      const key=row.source||"Bank 1";
      if(!sources.has(key))sources.set(key,{source:key,rows:0,excluded:0,credit:0n,debit:0n,net:0n,matched:0,mismatch:0,missingPlatform:0});
      const x=sources.get(key);x.rows++;
      if(e.kind==="duplicate"||e.kind==="invalid"){x.excluded++;continue}
      if(row.amount>0n)x.credit+=row.amount;else if(row.amount<0n)x.debit-=row.amount;
      x.net+=row.amount;if(e.kind==="match")x.matched++;if(e.kind==="difference")x.mismatch++;if(e.kind==="missingPlatform")x.missingPlatform++;
    }
    return [...sources.values()].sort((a,b)=>a.source.localeCompare(b.source));
  }
  function sourceLocation(row){return (row.source?row.source+" / ":"")+row.row;}
  function dailySnapshot(result,date,currency){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.slice(0,4)==="0000"||!/^([A-Z]{3})$/.test(currency))throw Error(L("请选择有效日期及三个英文字母的币别 / Select a valid date and currency","Select a valid date and currency"));
    const stamp=new Date(date+"T00:00:00Z");if(!Number.isFinite(stamp.getTime())||stamp.toISOString().slice(0,10)!==date)throw Error(L("日期无效 / Invalid date","Invalid date"));
    return {date,currency,bankCount:result.sources.length,platformRows:result.platformRows,bankRows:result.bankRows,creditDelta:result.audit.creditDelta,debitDelta:result.audit.debitDelta,netDelta:result.delta,exceptions:result.entries.length-result.counts.match,excluded:result.excludedP+result.excludedB};
  }
  function saveSnapshot(history,snapshot){
    const next=history.filter(x=>x.date!==snapshot.date||x.currency!==snapshot.currency);if(next.length>=90)throw Error(L("最多 90 组日期及币别 / 90 daily records maximum","90 daily records maximum"));
    return [...next,snapshot].sort((a,b)=>b.date.localeCompare(a.date)||a.currency.localeCompare(b.currency));
  }
  function exportHistory(history){
    const head=["Report date (user supplied)","Currency","Bank sources","Platform rows","Bank rows","Credit difference","Debit difference","Net difference","Exception groups","Excluded rows"];
    const rows=history.map(x=>[safeCell(x.date),safeCell(x.currency),safeCell(x.bankCount),safeCell(x.platformRows),safeCell(x.bankRows),safeCell(format(x.creditDelta),false),safeCell(format(x.debitDelta),false),safeCell(format(x.netDelta),false),safeCell(x.exceptions),safeCell(x.excluded)]);
    return "\uFEFF"+[head.map(x=>safeCell(x)).join(","),...rows.map(x=>x.join(","))].join("\r\n");
  }
  function reconcile(platform,bank){
    const maps=[new Map(),new Map()],entries=[];
    [platform,bank].forEach((rows,i)=>rows.forEach(x=>{
      if(!x.ref){entries.push({ref:"",kind:"invalid",p:i===0?[x]:[],b:i===1?[x]:[],pAmount:null,bAmount:null,delta:null,note:x.error||"Missing reference"});return}
      if(!maps[i].has(x.ref))maps[i].set(x.ref,[]);maps[i].get(x.ref).push(x);
    }));
    let pTotal=0n,bTotal=0n,excludedP=0,excludedB=0;
    const counts=Object.fromEntries(Object.keys(ERR).map(k=>[k,0]));
    for(const ref of new Set([...maps[0].keys(),...maps[1].keys()])){
      const p=maps[0].get(ref)||[],b=maps[1].get(ref)||[];
      let pAmount=null,bAmount=null,delta=null,kind,note="";
      if(p.length>1||b.length>1){kind="duplicate";note=L("平台 ","Platform ")+p.length+L(" / 银行 "," / Bank ")+b.length+" rows; excluded";}
      else if(p.some(x=>x.error)||b.some(x=>x.error)){kind="invalid";note=[...p,...b].map(x=>x.error).filter(Boolean).join("; ")}
      else{
        pAmount=p.length?p[0].amount:null;bAmount=b.length?b[0].amount:null;
        pTotal+=pAmount??0n;bTotal+=bAmount??0n;
        delta=(bAmount??0n)-(pAmount??0n);
        kind=!p.length?"missingPlatform":!b.length?"missingBank":delta===0n?"match":"difference";
      }
      entries.push({ref,kind,p,b,pAmount,bAmount,delta,note});
    }
    for(const x of entries){counts[x.kind]++;if(x.kind==="duplicate"||x.kind==="invalid"){excludedP+=x.p.length;excludedB+=x.b.length}}
    return {entries,counts,pTotal,bTotal,delta:bTotal-pTotal,excludedP,excludedB,platformRows:platform.length,bankRows:bank.length,audit:audit(entries),sources:bankSources(entries)};
  }
  // Repeated *mapped settlement IDs* may represent a payout batch, not a duplicate.
  // Never change original reconciliation totals, statuses or exclusions. Only flag one-to-many
  // groups that can be inspected with the original settlement report. No fuzzy subset matching.
  function settlementChecks(result){
    const groups=[];
    const sum=rows=>rows.reduce((n,r)=>n+r.amount,0n);
    const valid=rows=>rows.every(r=>!r.error&&typeof r.amount==="bigint");
    for(const e of result.entries){
      if(e.kind!=="duplicate"||!e.ref||!e.p.length||!e.b.length||(e.p.length>1&&e.b.length>1))continue;
      if(!valid(e.p)||!valid(e.b))continue;
      // Treat repeated bank rows across multiple banks as unresolved, not a split payout.
      if(new Set(e.b.map(r=>r.source||"Bank 1")).size!==1)continue;
      const platformNet=sum(e.p),bankNet=sum(e.b),delta=bankNet-platformNet;
      // An all-zero bank payment is not evidence of settlement.
      if(bankNet===0n&&platformNet===0n)continue;
      groups.push({ref:e.ref,p:e.p,b:e.b,platformNet,bankNet,delta,kind:delta===0n?"candidate":"difference"});
    }
    return {groups,exact:groups.filter(x=>x.kind==="candidate").length,differences:groups.filter(x=>x.kind==="difference").length};
  }
  function exportSettlementCSV(checks,meta={}){
    const head=["Mapped settlement reference","Review status (unconfirmed)","Platform rows","Bank rows","Platform net","Bank net","Bank minus platform","Report date (user supplied)","Currency (user supplied)"];
    const rows=checks.groups.map(x=>[safeCell(x.ref),safeCell(x.kind==="candidate"?"Equal net; verify original documents":"Net difference; verify original documents"),safeCell(x.p.map(r=>r.row).join(";")),safeCell(x.b.map(sourceLocation).join(";")),safeCell(format(x.platformNet),false),safeCell(format(x.bankNet),false),safeCell(format(x.delta),false),safeCell(meta.reportDate||""),safeCell(meta.currency||"")]);
    return "\uFEFF"+[head.map(x=>safeCell(x)),...rows].map(x=>x.join(",")).join("\r\n");
  }
  // Review priority is an explicit bookkeeping rule, not a fraud or credit-risk estimate.
  const PRIORITY={high:L("高优先 / High","High"),medium:L("一般复核 / Review","Review"),matched:L("一致 / Matched","Matched")};
  const abs=n=>n<0n?-n:n;
  function buildReview(result,threshold=10000n,reviewed=new Set()){
    if(typeof threshold!=="bigint"||threshold<0n)throw Error(L("门槛须为非负金额 / Use a nonnegative threshold","Use a nonnegative threshold"));
    const totals={high:0,medium:0,matched:0,reviewed:0,pending:0,unknown:0,absoluteDelta:0n};
    const items=result.entries.map((entry,index)=>{
      const absDelta=entry.delta===null?null:abs(entry.delta);let priority,reason;
      if(entry.kind==="match"){priority="matched";reason=L("编号和金额一致 / Exact reference and amount","Exact reference and amount");}
      else if(entry.kind==="duplicate"||entry.kind==="invalid"){priority="high";reason=L("重复或无效记录，无法可靠量化 / Duplicate or invalid; unquantified","Duplicate or invalid; unquantified");totals.unknown++}
      else if(absDelta!==null&&absDelta>=threshold){priority="high";reason=L("绝对差额达到门槛 / Absolute difference meets threshold","Absolute difference meets threshold")}
      else{priority="medium";reason=L("异常低于门槛 / Exception below threshold","Exception below threshold")}
      const done=priority!=="matched"&&reviewed.has(index);totals[priority]++;
      if(priority!=="matched"){if(done)totals.reviewed++;else totals.pending++;if(absDelta!==null)totals.absoluteDelta+=absDelta;}
      return {entry,index,priority,reason,absDelta,reviewed:done};
    });
    return {items,threshold,totals};
  }
  function filterReview(review,opts={}){
    const {status="exceptions",priority="all",source="all",query="",amount=null,reviewState="all",sort="priority"}=opts;
    if(amount!==null&&(typeof amount!=="bigint"||amount<0n))throw Error(L("金额搜索须为非负金额 / Invalid amount search","Invalid amount search"));
    const q=String(query).trim().toLowerCase();
    const arr=review.items.filter(x=>{
      const e=x.entry;
      if(status!=="all"&&(status==="exceptions"?e.kind==="match":e.kind!==status))return false;
      if(priority!=="all"&&x.priority!==priority)return false;
      if(source!=="all"&&(source==="no-bank"?e.b.length!==0:!e.b.some(r=>(r.source||"Bank 1")===source)))return false;
      if(reviewState==="pending"&&(x.priority==="matched"||x.reviewed))return false;
      if(reviewState==="reviewed"&&!x.reviewed)return false;
      if(amount!==null&&![e.pAmount,e.bAmount,e.delta].some(n=>n!==null&&abs(n)===amount))return false;
      if(q&&![e.ref,e.note,...e.b.map(sourceLocation),...e.p.map(r=>String(r.row)),...[...e.p,...e.b].flatMap(r=>[r.person??"",r.date??"",r.time??""])].some(v=>String(v).toLowerCase().includes(q)))return false;
      return true;
    });
    const rank={high:2,medium:1,matched:0};
    const compareDelta=(a,b)=>a.absDelta===b.absDelta?0:a.absDelta===null?1:b.absDelta===null?-1:a.absDelta>b.absDelta?-1:1;
    if(sort==="amount")arr.sort((a,b)=>compareDelta(a,b)||a.index-b.index);
    else if(sort==="priority")arr.sort((a,b)=>rank[b.priority]-rank[a.priority]||Number(a.reviewed)-Number(b.reviewed)||(a.absDelta===null&&b.absDelta!==null?-1:a.absDelta!==null&&b.absDelta===null?1:compareDelta(a,b))||a.index-b.index);
    return arr;
  }
  function sourceDescription(rows){
    return rows.slice(0,20).map(r=>sourceLocation(r)+": "+(r.person||"Not provided")+" | "+(r.date||"Not provided")+" | "+(r.time||"Not provided")+" | "+(r.amount==null?"Not available":r.amount>0n?"Incoming "+format(r.amount):r.amount<0n?"Outgoing "+format(-r.amount):"Zero "+format(r.amount))).join("\n")+(rows.length>20?"\nMore rows in Source Transactions CSV / Excel":"");
  }
  function sourceDetailRows(result){
    return [["Side","Source","Source row","Reference","Name / selected source text","Source transaction date / datetime (raw)","Source transaction time (raw)","Signed amount","Incoming","Outgoing","Direction","Group status","Row error","Report date (user supplied)","Currency (user supplied)"],...result.entries.flatMap(e=>[...e.p.map(r=>["Platform",r]),...e.b.map(r=>["Bank",r])].map(([side,r])=>[side,r.source||side,r.row,r.ref,r.person||"",r.date||"",r.time||"",r.amount,r.amount==null?null:r.amount>0n?r.amount:0n,r.amount==null?null:r.amount<0n?-r.amount:0n,r.amount==null?"Unavailable":r.amount>0n?"Incoming":r.amount<0n?"Outgoing":"Zero",ERR[e.kind],r.error||"",result.reportDate||"",result.currency||""]))];
  }
  function exportSourceCSV(result){return "\uFEFF"+sourceDetailRows(result).map(row=>row.map(v=>typeof v==="bigint"?safeCell(format(v),false):safeCell(v)).join(",")).join("\r\n")}
  function reviewRows(review,items=filterReview(review)){
    return [["Reference","Reconciliation status","Review priority","Review status","Reason","Platform amount","Bank amount","Bank minus platform","Absolute difference","Platform rows","Bank source locations","Note","Review threshold","Platform source transaction details","Bank source transaction details"],...items.map(x=>{const e=x.entry;return [e.ref,ERR[e.kind],PRIORITY[x.priority],x.priority==="matched"?"Not applicable":x.reviewed?"Marked reviewed":"Pending",x.reason,e.pAmount,e.bAmount,e.delta,x.absDelta,e.p.map(r=>r.row).join(";"),e.b.map(sourceLocation).join(";"),e.note,review.threshold,sourceDescription(e.p),sourceDescription(e.b)]})];
  }
  function exportReviewCSV(review,items,meta={}){
    const rows=reviewRows(review,items).map((row,i)=>[...row,...(i?[meta.reportDate||"",meta.currency||""]:["Report date (user supplied)","Currency (user supplied)"])]);return "\uFEFF"+rows.map(row=>row.map(v=>typeof v==="bigint"?safeCell(format(v),false):safeCell(v)).join(",")).join("\r\n");
  }
  function safeCell(value,protect=true){
    let s=String(value??"");
    if(protect&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  }
  function exportCSV(result){
    const meta=result.currencyCheck;const header=["Reference","Status","Platform rows","Bank rows","Platform amount","Bank amount","Bank minus platform","Note","Bank source locations","Platform source transaction details","Bank source transaction details",...(meta?["Report date","Currency","Currency check"]:[])].map(x=>safeCell(x)).join(",");
    const rows=result.entries.map(x=>[safeCell(x.ref),safeCell(ERR[x.kind]),safeCell(x.p.map(y=>y.row).join(";")),safeCell(x.b.map(y=>y.row).join(";")),safeCell(format(x.pAmount),false),safeCell(format(x.bAmount),false),safeCell(format(x.delta),false),safeCell(x.note),safeCell(x.b.map(sourceLocation).join(";")),safeCell(sourceDescription(x.p)),safeCell(sourceDescription(x.b)),...(meta?[safeCell(result.reportDate||""),safeCell(result.currency||""),safeCell(currencySummary(meta))]:[])].join(","));
    return "\uFEFF"+[header,...rows].join("\r\n");
  }
  return {parse,cents,format,normalize,suggestMapping,mappingValid,currencyCheck,currencySummary,currencies:CURRENCIES,reconcile,exportCSV,sourceDetailRows,exportSourceCSV,sourceDescription,settlementChecks,exportSettlementCSV,combineBanks,sourceLocation,dailySnapshot,saveSnapshot,exportHistory,buildReview,filterReview,reviewRows,exportReviewCSV,priorities:PRIORITY,labels:ERR};
});

