/* FUTURE X management insights: exact integer cents, single currency, saved summary records only. */
(function(root,factory){
  const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.FXInsights=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const L=(zh,en)=>typeof document!=="undefined"&&document.documentElement.lang==="en"?en:zh;
  const fields={netDelta:L("净额差","Net difference"),creditDelta:L("入金差","Credit difference"),debitDelta:L("出款差","Debit difference"),exceptions:L("异常组数","Exception groups"),excluded:L("排除行数","Excluded rows")};
  const abs=n=>n<0n?-n:n;
  function validDate(d){
    if(typeof d!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d)||d.slice(0,4)==="0000")return false;
    const t=new Date(d+"T00:00:00Z");return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===d;
  }
  function currencies(history){return [...new Set(history.map(x=>x.currency))].filter(x=>/^[A-Z]{3}$/.test(x)).sort()}
  function analyze(history,{currency="",from="",to=""}={}){
    if(!Array.isArray(history)||history.length>90)throw Error(L("日汇总资料无效","Invalid daily summary data"));
    if(!/^[A-Z]{3}$/.test(currency))throw Error(L("请选择单一币别","Select one currency"));
    if((from&&!validDate(from))||(to&&!validDate(to)))throw Error(L("请选择有效日期","Select a valid date"));
    if(from&&to&&from>to)throw Error(L("开始日期不能晚于结束日期","Start date must not be after end date"));
    const rows=history.filter(x=>x.currency===currency&&(!from||x.date>=from)&&(!to||x.date<=to)).slice().sort((a,b)=>a.date.localeCompare(b.date));
    const seen=new Set(),total={netDelta:0n,creditDelta:0n,debitDelta:0n,absoluteNet:0n,absoluteCredit:0n,absoluteDebit:0n,exceptions:0,excluded:0,platformRows:0,bankRows:0,offsetDays:0,zeroNetExceptionDays:0};
    let peak=null;
    for(const x of rows){
      if(!validDate(x.date)||seen.has(x.date)||!["netDelta","creditDelta","debitDelta"].every(k=>typeof x[k]==="bigint")||x.netDelta!==x.creditDelta-x.debitDelta||!["exceptions","excluded","platformRows","bankRows"].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0))throw Error(L("日汇总资料不一致，请重新核对","Inconsistent daily summary data; verify again"));
      seen.add(x.date);total.netDelta+=x.netDelta;total.creditDelta+=x.creditDelta;total.debitDelta+=x.debitDelta;
      total.absoluteNet+=abs(x.netDelta);total.absoluteCredit+=abs(x.creditDelta);total.absoluteDebit+=abs(x.debitDelta);
      total.exceptions+=x.exceptions;total.excluded+=x.excluded;total.platformRows+=x.platformRows;total.bankRows+=x.bankRows;
      if(x.netDelta===0n&&x.creditDelta!==0n&&x.debitDelta!==0n)total.offsetDays++;
      if(x.netDelta===0n&&x.exceptions>0)total.zeroNetExceptionDays++;
      if(!peak||abs(x.netDelta)>=abs(peak.netDelta))peak=x;
    }
    const latest=rows.at(-1)||null,previous=rows.at(-2)||null;
    return {currency,from,to,rows,days:rows.length,total,peak,latest,previous,change:latest&&previous?latest.netDelta-previous.netDelta:null};
  }
  function chart(analysis,metric="netDelta"){
    if(!Object.hasOwn(fields,metric))throw Error(L("未知图表指标","Unknown chart metric"));
    const values=analysis.rows.map(x=>({date:x.date,value:BigInt(x[metric])}));
    const max=values.reduce((m,x)=>abs(x.value)>m?abs(x.value):m,0n);
    return {metric,label:fields[metric],max,points:values.map(x=>({...x,scale:max?Number(abs(x.value)*10000n/max):0}))};
  }
  function workbook(analysis){
    const a=analysis,t=a.total;
    if(!a.days)throw Error(L("没有可导出的记录","No records to export"));
    const s=[[L("Item / 项目","Item"),L("Value / 数值","Value")],["Currency",a.currency],["Selected from",a.from||"Unrestricted"],["Selected to",a.to||"Unrestricted"],["First recorded date",a.rows[0].date],["Last recorded date",a.latest.date],["Recorded days",a.days],["Signed net difference total",t.netDelta],["Signed credit difference total",t.creditDelta],["Signed debit difference total",t.debitDelta],["Sum of absolute daily net differences",t.absoluteNet],["Sum of absolute daily credit differences",t.absoluteCredit],["Sum of absolute daily debit differences",t.absoluteDebit],["Exception groups (sum)",t.exceptions],["Excluded rows (sum)",t.excluded],["Platform rows (sum)",t.platformRows],["Bank rows (sum)",t.bankRows],["Zero-net offset days",t.offsetDays],["Zero-net days with exception groups",t.zeroNetExceptionDays],["Largest absolute net difference date",a.peak.date],["Largest absolute net difference (signed)",a.peak.netDelta],["Latest recorded date",a.latest.date],["Latest net difference",a.latest.netDelta],["Previous recorded date",a.previous?.date||"Unavailable"],["Previous recorded net difference",a.previous?.netDelta??null],["Latest minus previous recorded net difference",a.change],["Notice","User-tagged stored daily summaries only. Missing dates are not zero. Confirm periods are nonoverlapping. Absolute totals are not loss. Not an audit."]];
    const detail=[["Date","Currency","Bank sources","Platform rows","Bank rows","Credit difference","Debit difference","Net difference","Absolute daily net difference","Exception groups","Excluded rows"],...a.rows.map(x=>[x.date,x.currency,x.bankCount,x.platformRows,x.bankRows,x.creditDelta,x.debitDelta,x.netDelta,abs(x.netDelta),x.exceptions,x.excluded])];
    return [{name:"Management Summary",rows:s},{name:"Daily Records",rows:detail}];
  }
  function preview(){
    return [["2026-12-25","MYR",20n,0n,2,0],["2026-12-26","MYR",89n,0n,3,1],["2026-12-28","MYR",-450n,100n,4,0],["2026-12-30","MYR",1000n,1000n,2,0],["2026-12-31","MYR",150n,0n,1,0],["2026-12-30","USD",500n,100n,2,0]].map(([date,currency,creditDelta,debitDelta,exceptions,excluded])=>({date,currency,bankCount:2,platformRows:80,bankRows:82,creditDelta,debitDelta,netDelta:creditDelta-debitDelta,exceptions,excluded}));
  }
  return {currencies,analyze,chart,workbook,preview,fields};
});
