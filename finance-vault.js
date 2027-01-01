/* FUTURE X 12.0 opt-in local encrypted archives. No network or persistence in this module. */
(function(root,factory){
  const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.FXVault=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const L=(zh,en)=>typeof document!=="undefined"&&document.documentElement.lang==="en"?en:zh;
  const FORMAT="FUTURE-X-FINANCE-VAULT",VERSION=1,ITERATIONS=600000,MAX_REPORT=3*1024*1024,MAX_PLAIN=5*1024*1024,MAX_ENVELOPE=8*1024*1024;
  const enc=new TextEncoder(),dec=new TextDecoder("utf-8",{fatal:true});
  const AAD=enc.encode(FORMAT+"|"+VERSION+"|PBKDF2-HMAC-SHA256|"+ITERATIONS+"|AES-256-GCM");
  const fail=()=>{throw Error(L("保险库格式或内容无效 / Invalid vault format or content","Invalid vault format or content"))};
  const need=x=>{if(!x)fail()};
  function cryptoAPI(){const c=globalThis.crypto;if(!c?.subtle||!c.getRandomValues)throw Error(L("需要支持 Web Crypto 的安全 HTTPS 浏览器 / Secure Web Crypto required","Secure Web Crypto required"));return c}
  function checkPassword(password){if(typeof password!=="string"||password.length<12||password.length>256||!password.trim())throw Error(L("密码须为 12 至 256 字符 / Password length 12–256","Password length 12–256"));}
  function b64(bytes){let s="";for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s)}
  function unb64(s,max){need(typeof s==="string"&&s.length<=Math.ceil(max/3)*4&&s.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(s));let raw;try{raw=atob(s)}catch{fail()}need(raw.length<=max);return Uint8Array.from(raw,c=>c.charCodeAt(0))}
  async function key(c,password,salt){const secret=enc.encode(password);try{const base=await c.subtle.importKey("raw",secret,"PBKDF2",false,["deriveKey"]);return await c.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:ITERATIONS},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}finally{secret.fill(0)}}
  async function encrypt(payload,password){
    checkPassword(password);const c=cryptoAPI(),salt=c.getRandomValues(new Uint8Array(16)),iv=c.getRandomValues(new Uint8Array(12)),plain=enc.encode(JSON.stringify(payload));
    try{need(plain.length<=MAX_PLAIN);const k=await key(c,password,salt),cipher=new Uint8Array(await c.subtle.encrypt({name:"AES-GCM",iv,additionalData:AAD,tagLength:128},k,plain));
      return JSON.stringify({format:FORMAT,version:VERSION,kdf:"PBKDF2-HMAC-SHA256",iterations:ITERATIONS,cipher:"AES-256-GCM",salt:b64(salt),iv:b64(iv),data:b64(cipher)});
    }finally{plain.fill(0)}
  }
  async function decrypt(raw,password){
    checkPassword(password);need(typeof raw==="string"&&raw.length<=MAX_ENVELOPE);let e;try{e=JSON.parse(raw)}catch{fail()}
    need(e&&e.format===FORMAT&&e.version===VERSION&&e.kdf==="PBKDF2-HMAC-SHA256"&&e.iterations===ITERATIONS&&e.cipher==="AES-256-GCM");
    const salt=unb64(e.salt,16),iv=unb64(e.iv,12),data=unb64(e.data,MAX_PLAIN+16);need(salt.length===16&&iv.length===12&&data.length>=17);
    const c=cryptoAPI(),k=await key(c,password,salt);let rawPlain;
    try{rawPlain=new Uint8Array(await c.subtle.decrypt({name:"AES-GCM",iv,additionalData:AAD,tagLength:128},k,data));return JSON.parse(dec.decode(rawPlain))}
    catch{throw Error(L("密码错误或保险库已损坏 / Incorrect password or damaged archive","Incorrect password or damaged archive"))}
    finally{if(rawPlain)rawPlain.fill(0)}
  }
  function cleanText(v,max){need(typeof v==="string"&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v));return v.trim()}
  const headerKey=x=>String(x).trim().toLowerCase();
  const keys=mode=>mode==="signed"?["ref","amount"]:mode==="split"?["ref","debit","credit"]:(fail());
  function validateTemplate(t){need(t&&typeof t==="object");const name=cleanText(t.name,60),mode=t.mode,fields=keys(mode);need(t.columns&&typeof t.columns==="object");
    const columns=Object.fromEntries(fields.map(k=>[k,cleanText(t.columns[k],128)]));need(new Set(Object.values(columns).map(headerKey)).size===fields.length);return {name,mode,columns}}
  function makeTemplate(name,table,map){
    const fields=keys(map.mode);need(Array.isArray(table.header));const idx=fields.map(k=>map[k]);need(idx.every(i=>Number.isInteger(i)&&i>=0&&i<table.header.length)&&new Set(idx).size===idx.length);
    const t=validateTemplate({name,mode:map.mode,columns:Object.fromEntries(fields.map(k=>[k,String(table.header[map[k]])]))});applyTemplate(t,table);return t;
  }
  function applyTemplate(template,table){
    const t=validateTemplate(template);need(Array.isArray(table.header));const map={mode:t.mode};
    for(const k of keys(t.mode)){const matches=[];table.header.forEach((h,i)=>{if(headerKey(h)===headerKey(t.columns[k]))matches.push(i)});if(matches.length!==1)throw Error(L("模板栏位缺少或重复：","Template column missing or duplicated: ")+t.columns[k]+" / Missing or ambiguous header");map[k]=matches[0]}
    return map;
  }
  function saveTemplate(templates,template){
    const t=validateTemplate(template),list=templates.filter(x=>headerKey(x.name)!==headerKey(t.name));if(list.length>=30)throw Error(L("最多 30 个栏位模板 / 30 template limit","30 template limit"));
    return [...list,t].sort((a,b)=>a.name.localeCompare(b.name));
  }
  const counts=["bankCount","platformRows","bankRows","exceptions","excluded"],amounts=["creditDelta","debitDelta","netDelta"];
  function reportSummary(x,packing){
    need(x&&typeof x==="object"&&typeof x.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&x.date.slice(0,4)!=="0000"&&typeof x.currency==="string"&&/^[A-Z]{3}$/.test(x.currency));
    const date=new Date(x.date+"T00:00:00Z");need(Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===x.date);
    const row={date:x.date,currency:x.currency};for(const k of counts){need(Number.isInteger(x[k])&&x[k]>=0&&x[k]<=20000);row[k]=x[k]}need(row.bankCount>=1&&row.bankCount<=5&&row.platformRows<=10000&&row.bankRows<=10000&&row.excluded<=row.platformRows+row.bankRows&&row.exceptions<=row.platformRows+row.bankRows);
    for(const k of amounts){const v=packing&&typeof x[k]==="bigint"?String(x[k]):x[k];need(typeof v==="string"&&/^-?\d{1,24}$/.test(v));row[k]=packing?BigInt(v).toString():BigInt(v)}
    need(BigInt(row.netDelta)===BigInt(row.creditDelta)-BigInt(row.debitDelta));return row;
  }
  function workspace(history,templates,packing){
    need(Array.isArray(history)&&history.length<=90&&Array.isArray(templates)&&templates.length<=30);
    const summaries=history.map(x=>reportSummary(x,packing)),ts=templates.map(validateTemplate);
    need(new Set(summaries.map(x=>x.date+"|"+x.currency)).size===summaries.length&&new Set(ts.map(x=>headerKey(x.name))).size===ts.length);
    return {kind:"workspace",history:summaries.sort((a,b)=>b.date.localeCompare(a.date)||a.currency.localeCompare(b.currency)),templates:ts.sort((a,b)=>a.name.localeCompare(b.name))};
  }
  function reportBytes(bytes){need(bytes instanceof Uint8Array&&bytes.length>=4&&bytes.length<=MAX_REPORT&&bytes[0]===80&&bytes[1]===75&&bytes[2]===3&&bytes[3]===4);return bytes}
  async function sealWorkspace(history,templates,password){return encrypt(workspace(history,templates,true),password)}
  async function sealReport(bytes,password){return encrypt({kind:"report",xlsx:b64(reportBytes(bytes))},password)}
  async function open(raw,password){const v=await decrypt(raw,password);need(v&&typeof v==="object");if(v.kind==="workspace")return workspace(v.history,v.templates,false);if(v.kind==="report")return {kind:"report",bytes:reportBytes(unb64(v.xlsx,MAX_REPORT))};fail()}
  return {sealWorkspace,sealReport,open,makeTemplate,applyTemplate,saveTemplate,checkPassword,MAX_ENVELOPE,MAX_REPORT,ITERATIONS};
});
