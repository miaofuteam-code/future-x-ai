/* FUTURE X dual-ledger reconciliation. Pure local logic, exact integer cents. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;else root.FXDual=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const LIMIT=2000000,ROWS=10000,COLS=128;
  const ERR={match:"一致 / Matched",difference:"金额差异 / Amount mismatch",missingBank:"银行缺少 / Missing in bank",missingPlatform:"平台缺少 / Missing in platform",duplicate:"重复编号 / Duplicate reference",invalid:"无效记录 / Invalid record"};
  function detect(text){
    const counts={",":0,"\t":0,";":0};let quoted=false;
    for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){i++;continue}quoted=!quoted;continue}
      if(!quoted){if(c==="\n"||c==="\r")break;if(c in counts)counts[c]++}}
    if(counts["\t"]>0)return "\t";
    return counts[";"]>counts[","]?";":",";
  }
  function parse(raw){
    if(typeof raw!=="string"||raw.length>LIMIT)throw Error("文件超过 2 MB 文本限制 / Text is too large");
    const text=raw.replace(/^\uFEFF/,"");if(text.includes("\uFFFD"))throw Error("请以 UTF-8 保存文件 / Invalid UTF-8 text");
    const delim=detect(text.trimStart());let all=[],row=[],field="",quoted=false,closed=false;
    const endField=()=>{row.push(field);if(row.length>COLS)throw Error("最多 128 列 / Too many columns");field="";closed=false};
    const endRow=()=>{endField();all.push(row);row=[];if(all.length>ROWS+1)throw Error("最多 10,000 笔资料 / Too many rows")};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
      if(c===delim){endField();continue}
      if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;endRow();continue}
      if(closed)throw Error("CSV 引号格式错误 / Invalid character after closing quote");
      if(c==='"'){if(field.length!==0)throw Error("CSV 引号格式错误 / Invalid quote");quoted=true}else field+=c;
    }
    if(quoted)throw Error("CSV 引号未关闭 / Unclosed quote");
    if(field.length||row.length||closed)endRow();
    const kept=all.map((cells,i)=>({cells,row:i+1})).filter(x=>x.cells.some(v=>v.trim()!==""));
    if(!kept.length||kept[0].cells.length<2)throw Error("需要标题及至少两个栏位 / Header with at least two columns required");
    const header=kept.shift().cells.map((x,i)=>x.trim()||("Column "+(i+1)));
    if(!kept.length)throw Error("没有交易记录 / No transaction rows");
    return {header,rows:kept};
  }
  function cents(value){
    let s=String(value??"").trim(),neg=false;
    if(s.startsWith("(")&&s.endsWith(")")){neg=true;s=s.slice(1,-1)}
    else if(s[0]==="-"||s[0]==="+"){neg=s[0]==="-";s=s.slice(1)}
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))throw Error("金额格式不正确 / Invalid amount");
    const [a,b=""]=s.replaceAll(",","").split(".");if(a.length>15)throw Error("金额过大 / Amount too large");
    const n=BigInt(a)*100n+BigInt(b.padEnd(2,"0"));return neg?-n:n;
  }
  function format(n){if(n===null||n===undefined)return "";const neg=n<0n;if(neg)n=-n;return (neg?"-":"")+(n/100n).toString()+"."+(n%100n).toString().padStart(2,"0")}
  function normalize(table,map){
    const validIndex=i=>Number.isInteger(i)&&i>=0&&i<table.header.length;
    const indices=map.mode==="split"?[map.ref,map.debit,map.credit]:[map.ref,map.amount];
    if((map.mode!=="split"&&map.mode!=="signed")||!indices.every(validIndex)||new Set(indices).size!==indices.length)throw Error("请选取不同的正确栏位 / Map distinct columns");
    return table.rows.map(({cells,row,invalidCols=[]})=>{
      let raw=(cells[map.ref]??"").trim();const ref=raw.length>0&&raw.length<=128&&!/[\u0000-\u001f\u007f]/.test(raw)?raw:"";
      const out={ref,row,amount:null,error:""};
      try{
        if(!ref)throw Error("缺少或无效编号 / Missing or invalid reference");
        if(cells.length!==table.header.length)throw Error("栏位数不符 / Column count mismatch");
        if(indices.some(i=>invalidCols.includes(i)))throw Error("选取栏位包含公式或 Excel 错误，请转换为数值 / Formula or Excel error in selected columns");
        if(map.mode==="split"){
          const d=cells[map.debit].trim(),c=cells[map.credit].trim();
          if(!d&&!c)throw Error("借贷金额皆空白 / Both amounts blank");
          const debit=d?cents(d):0n,credit=c?cents(c):0n;
          if(debit<0n||credit<0n||(debit!==0n&&credit!==0n))throw Error("借贷须为非负且仅一边有金额 / Invalid debit-credit pair");
          out.amount=credit-debit;
        }else out.amount=cents(cells[map.amount]);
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
      groups.get(key)[side].push({ref:x.ref,row:(side==="platform"?x.p:x.b)[0].row});
    }
    const candidates=Array.from(groups.values()).filter(g=>g.platform.length&&g.bank.length).map(g=>({...g,kind:g.platform.length===1&&g.bank.length===1?"unique":"ambiguous"}));
    candidates.sort((a,b)=>a.kind!==b.kind?(a.kind==="unique"?-1:1):a.amount===b.amount?0:a.amount>b.amount?-1:1);
    const creditDelta=totals.bank.credit-totals.platform.credit,debitDelta=totals.bank.debit-totals.platform.debit;
    const netDelta=creditDelta-debitDelta;
    return {totals,creditDelta,debitDelta,netDelta,offsetWarning:netDelta===0n&&(creditDelta!==0n||debitDelta!==0n),
      candidates,unique:candidates.filter(x=>x.kind==="unique").length,ambiguous:candidates.filter(x=>x.kind==="ambiguous").length};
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
      if(p.length>1||b.length>1){kind="duplicate";note="平台 "+p.length+" / 银行 "+b.length+" rows; excluded";}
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
    return {entries,counts,pTotal,bTotal,delta:bTotal-pTotal,excludedP,excludedB,platformRows:platform.length,bankRows:bank.length,audit:audit(entries)};
  }
  function safeCell(value,protect=true){
    let s=String(value??"");
    if(protect&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  }
  function exportCSV(result){
    const header=["Reference","Status","Platform rows","Bank rows","Platform amount","Bank amount","Bank minus platform","Note"].map(x=>safeCell(x)).join(",");
    const rows=result.entries.map(x=>[safeCell(x.ref),safeCell(ERR[x.kind]),safeCell(x.p.map(y=>y.row).join(";")),safeCell(x.b.map(y=>y.row).join(";")),safeCell(format(x.pAmount),false),safeCell(format(x.bAmount),false),safeCell(format(x.delta),false),safeCell(x.note)].join(","));
    return "\uFEFF"+[header,...rows].join("\r\n");
  }
  return {parse,cents,format,normalize,reconcile,exportCSV,labels:ERR};
});
