const origin='https://miaofuteam-code.github.io';
export const validUser=s=>typeof s==='string'&&/^[a-z0-9_]{4,32}$/.test(s);
export const validPassword=s=>typeof s==='string'&&s.length>=12&&s.length<=128;
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const encode=s=>new TextEncoder().encode(s);
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',encode(s)));
async function hash(p,s){const k=await crypto.subtle.importKey('raw',encode(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encode(s),iterations:600000},k,256))}
function equal(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function reply(d,status=200){return new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Vary':'Origin'}})}

const TRAFFIC_CHANNELS=["tiktok","facebook","instagram","youtube","reddit","product-hunt","linkedin","telegram","xiaohongshu","x"];
const trafficPath=(id,kind)=>'/future-x-ai/campaign/'+(kind==='intent'?'launch-':'')+id+'.html';
const trafficPaths=TRAFFIC_CHANNELS.flatMap(id=>['landing','intent'].map(kind=>trafficPath(id,kind)));
const TRAFFIC_QUERY=`query GrowthTraffic($accountTag: String!, $previous: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!, $current: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!) {
 viewer { accounts(filter: {accountTag: $accountTag}) {
 previous: rumPageloadEventsAdaptiveGroups(limit: 20, filter: $previous) { count dimensions { requestPath } }
 current: rumPageloadEventsAdaptiveGroups(limit: 20, filter: $current) { count dimensions { requestPath } }
 } }
}`;
function trafficConfig(env){
 try{const d=JSON.parse(env.FX_CF_ANALYTICS_CONFIG||'');if(!/^[a-f0-9]{32}$/i.test(d.accountTag)||!/^[a-f0-9]{32}$/i.test(d.siteTag)||typeof d.token!=='string'||!/^[A-Za-z0-9_-]{20,200}$/.test(d.token))return null;return d;}catch{return null}
}
export function trafficRequest(config,now=Date.now()){
 const DAY=86400000, today=Math.floor(now/DAY)*DAY;
 const iso=n=>new Date(n).toISOString(),day=n=>iso(n).slice(0,10);
 const filter=(from,to)=>({AND:[{datetime_geq:iso(from)},{datetime_lt:iso(to)},{requestHost:'miaofuteam-code.github.io'},{siteTag:config.siteTag},{bot:0},{OR:trafficPaths.map(requestPath=>({requestPath}))}]});
 return {query:TRAFFIC_QUERY,variables:{accountTag:config.accountTag,previous:filter(today-14*DAY,today-7*DAY),current:filter(today-7*DAY,today)},periods:{previous:{from:day(today-14*DAY),to:day(today-8*DAY)},current:{from:day(today-7*DAY),to:day(today-DAY)}}};
}
export function trafficResult(payload,periods){
 if(!payload||payload.errors?.length||!Array.isArray(payload.data?.viewer?.accounts)||payload.data.viewer.accounts.length!==1)throw Error('upstream data unavailable');
 const data=payload.data.viewer.accounts[0],out={};
 for(const k of ['previous','current']){
  const rows=data[k];if(!Array.isArray(rows)||rows.length>20)throw Error('invalid traffic rows');
  const found=new Map();
  for(const row of rows){const path=row?.dimensions?.requestPath;if(!trafficPaths.includes(path)||found.has(path)||!Number.isSafeInteger(row.count)||row.count<0||row.count>1e9)throw Error('invalid traffic count');found.set(path,row.count)}
  out[k]={...periods[k],rows:Object.fromEntries(TRAFFIC_CHANNELS.map(id=>[id,{landing:found.get(trafficPath(id,'landing'))??null,intent:found.get(trafficPath(id,'intent'))??null}]))};
 }
 return {version:1,source:'cloudflare-rum',timezone:'UTC',previous:out.previous,current:out.current};
}
async function getTraffic(env){
 const cfg=trafficConfig(env);if(!cfg)return null;
 const {query,variables,periods}=trafficRequest(cfg);
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),8000);
 try{const r=await fetch('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},body:JSON.stringify({query,variables}),redirect:'error',signal:abort.signal});
 if(!r.ok)throw Error('upstream unavailable');
 return trafficResult(await r.json(),periods);
 }finally{clearTimeout(timer)}
}
export default {async fetch(req,env){if(req.headers.get('Origin')!==origin)return reply({error:'origin'},403);if(req.method==='OPTIONS')return reply({});if(new URL(req.url).pathname==='/security-check'&&req.method==='POST'){try{const supplied=req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(!supplied||typeof env.ADMIN_TOKEN!=='string'||!/^[a-f0-9]{64}$/.test(env.ADMIN_TOKEN)||!equal(await digest(supplied),await digest(env.ADMIN_TOKEN)))return reply({error:'unauthorized'},401);if(!env.ACCOUNT_LIMIT||!(await env.ACCOUNT_LIMIT.limit({key:'security-check'})).success)return reply({error:'rate limit'},429);const salt=random(16),p=random(24),h=await hash(p,salt);return reply({passwordHash:h.length===64,iterations:600000,registrationEnabled:env.GLOBAL_ACCOUNTS_ENABLED==='true'})}catch{return reply({error:'security check failed'},503)}}if(new URL(req.url).pathname==='/health'&&req.method==='GET'){try{if(!env.ACCOUNTS||!env.ACCOUNT_LIMIT)return reply({database:false,ready:false},503);const row=await env.ACCOUNTS.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('global_accounts','global_sessions','global_daily')").first();return reply({database:row.n===3,ready:row.n===3&&env.GLOBAL_ACCOUNTS_ENABLED==='true',registrationEnabled:env.GLOBAL_ACCOUNTS_ENABLED==='true'},row.n===3?200:503)}catch{return reply({database:false,ready:false},503)}}if(new URL(req.url).pathname==='/analytics-health'&&req.method==='GET')return reply({version:1,configured:!!trafficConfig(env)});if(new URL(req.url).pathname==='/admin/traffic'&&req.method==='GET'){
 try{
  const supplied=req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!supplied||typeof env.ADMIN_TOKEN!=='string'||!/^[a-f0-9]{64}$/.test(env.ADMIN_TOKEN)||!equal(await digest(supplied),await digest(env.ADMIN_TOKEN)))return reply({error:'unauthorized'},401);
  if(!env.ACCOUNT_LIMIT||!(await env.ACCOUNT_LIMIT.limit({key:'admin-traffic'})).success)return reply({error:'rate limit'},429);
  if(!trafficConfig(env))return reply({error:'not configured'},503);
  const result=await getTraffic(env);return reply(result);
 }catch{return reply({error:'analytics unavailable'},503)}
}if(new URL(req.url).pathname==='/admin/growth'&&req.method==='GET'){
  try{
    const supplied=req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if(!supplied||typeof env.ADMIN_TOKEN!=='string'||!/^[a-f0-9]{64}$/.test(env.ADMIN_TOKEN)||!equal(await digest(supplied),await digest(env.ADMIN_TOKEN)))return reply({error:'unauthorized'},401);
    if(!env.ACCOUNTS||!env.ACCOUNT_LIMIT)return reply({error:'unavailable'},503);
    if(!(await env.ACCOUNT_LIMIT.limit({key:'admin-growth'})).success)return reply({error:'rate limit'},429);
    const today=Math.floor(Date.now()/86400000)*86400000, from=new Date(today-28*86400000).toISOString().slice(0,10), to=new Date(today-86400000).toISOString().slice(0,10);
    // One read-only SQL statement: completed UTC days, daily activity and retained referred accounts.
    const rows=await env.ACCOUNTS.prepare(`WITH RECURSIVE dates(day) AS (SELECT ? UNION ALL SELECT date(day,'+1 day') FROM dates WHERE day<?),
      activity AS (SELECT day,SUM(CASE WHEN event='registration' THEN count ELSE 0 END) AS registrations,SUM(CASE WHEN event='login' THEN count ELSE 0 END) AS logins FROM global_daily WHERE day BETWEEN ? AND ? GROUP BY day),
      referred AS (SELECT date(created_at/1000,'unixepoch') AS day,COUNT(*) AS referrals FROM global_accounts WHERE invited_by IS NOT NULL AND created_at>=? AND created_at<? GROUP BY day)
      SELECT dates.day,COALESCE(activity.registrations,0) AS registrations,COALESCE(activity.logins,0) AS logins,COALESCE(referred.referrals,0) AS referrals FROM dates LEFT JOIN activity USING(day) LEFT JOIN referred USING(day) ORDER BY dates.day`)
      .bind(from,to,from,to,today-28*86400000,today).all();
    return reply({version:1,timezone:'UTC',from,to,registrationEnabled:env.GLOBAL_ACCOUNTS_ENABLED==='true',daily:rows.results||[]});
  }catch{return reply({error:'unavailable'},503)}
}if(env.GLOBAL_ACCOUNTS_ENABLED!=='true'||!env.ACCOUNTS||!env.ACCOUNT_LIMIT)return reply({error:'disabled'},503);const db=env.ACCOUNTS,path=new URL(req.url).pathname;try{if(!(await env.ACCOUNT_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'})).success)return reply({error:'rate limit'},429);
if(path==='/admin/stats'&&req.method==='GET'){const configured=env.ADMIN_TOKEN;const supplied=req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(typeof configured!=='string'||!/^[a-f0-9]{64}$/.test(configured)||!supplied||!equal(await digest(supplied),await digest(configured)))return reply({error:'unauthorized'},401);const accounts=await db.prepare('SELECT COUNT(*) AS n FROM global_accounts').first();const referrals=await db.prepare('SELECT COUNT(*) AS n FROM global_accounts WHERE invited_by IS NOT NULL').first();const sessions=await db.prepare('SELECT COUNT(DISTINCT account_id) AS n FROM global_sessions WHERE expires_at>?').bind(Date.now()).first();const daily=await db.prepare('SELECT day,event,count FROM global_daily WHERE day>=? ORDER BY day,event').bind(new Date(Date.now()-29*86400000).toISOString().slice(0,10)).all();return reply({accounts:accounts.n,referrals:referrals.n,accountsWithValidSessions:sessions.n,daily:daily.results||[]})}
if(req.method==='POST'&&['/register','/login'].includes(path)){const reader=req.body?.getReader();if(!reader)return reply({error:'body'},400);let raw='',n=0;const dec=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>4096){await reader.cancel();return reply({error:'too large'},413)}raw+=dec.decode(value,{stream:true})}raw+=dec.decode();let d;try{d=JSON.parse(raw)}catch{return reply({error:'invalid JSON'},400)}const u=typeof d?.username==='string'?d.username.trim().toLowerCase():'',p=d?.password;if(!validUser(u)||!validPassword(p))return reply({error:'invalid format'},400);
  const registering=path==='/register';
  const writes=[];
  let a;
  if(registering){
    const invite=d.invite??'';
    if(typeof invite!=='string'||(invite&&!/^[a-f0-9]{24}$/.test(invite)))return reply({error:'invite'},400);
    const parent=invite?await db.prepare('SELECT id FROM global_accounts WHERE invite_code=?').bind(invite).first():null;
    if(invite&&!parent)return reply({error:'invite'},400);
    const salt=random(16);
    a={id:random(16),username:u,invite_code:random(12)};
    writes.push(db.prepare('INSERT INTO global_accounts(id,username,password_hash,salt,invite_code,invited_by,created_at) VALUES(?,?,?,?,?,?,?)')
      .bind(a.id,u,await hash(p,salt),salt,a.invite_code,parent?.id||null,Date.now()));
  }else{
    a=await db.prepare('SELECT * FROM global_accounts WHERE username=?').bind(u).first();
    const h=await hash(p,a?.salt||'00000000000000000000000000000000');
    if(!a||!equal(h,a.password_hash))return reply({error:'invalid credentials'},401);
  }
  // Keep the new account, session and activity count in one D1 transaction.
  const token=random(32);
  const now=Date.now();
  writes.push(db.prepare('INSERT INTO global_sessions(token_hash,account_id,expires_at) VALUES(?,?,?)')
    .bind(await digest(token),a.id,now+86400000));
  writes.push(db.prepare('INSERT INTO global_daily(day,event,count) VALUES(?,?,1) ON CONFLICT(day,event) DO UPDATE SET count=count+1')
    .bind(new Date(now).toISOString().slice(0,10),registering?'registration':'login'));
  try{
    await db.batch(writes);
  }catch(e){
    if(registering&&String(e).includes('UNIQUE constraint failed: global_accounts.username'))
      return reply({error:'registration unavailable'},409);
    throw e;
  }
  return reply({token,username:a.username,invite:a.invite_code});
}
if(path==='/referral-ranking'&&req.method==='GET'){
  const t=req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!t)return reply({error:'unauthorized'},401);
  const a=await db.prepare('SELECT account_id FROM global_sessions WHERE token_hash=? AND expires_at>?').bind(await digest(t),Date.now()).first();
  if(!a)return reply({error:'unauthorized'},401);
  const own=await db.prepare('SELECT COUNT(*) AS n FROM global_accounts WHERE invited_by=?').bind(a.account_id).first();
  const rank=await db.prepare('SELECT COUNT(*) AS n FROM (SELECT invited_by FROM global_accounts WHERE invited_by IS NOT NULL GROUP BY invited_by HAVING COUNT(*)>?)').bind(own.n).first();
  const top=await db.prepare('SELECT COUNT(*) AS referrals FROM global_accounts WHERE invited_by IS NOT NULL GROUP BY invited_by ORDER BY referrals DESC LIMIT 10').all();
  return reply({myReferrals:own.n,myRank:own.n>0?rank.n+1:null,top:(top.results||[]).map(x=>({referrals:x.referrals}))});
}
if((path==='/me'&&req.method==='GET')||(path==='/logout'&&req.method==='POST')){const t=req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(!t)return reply({error:'unauthorized'},401);const h=await digest(t);const a=await db.prepare('SELECT a.id,a.username,a.invite_code FROM global_sessions s JOIN global_accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>?').bind(h,Date.now()).first();if(!a)return reply({error:'unauthorized'},401);if(path==='/logout'){await db.prepare('DELETE FROM global_sessions WHERE token_hash=?').bind(h).run();return reply({ok:true})}const c=await db.prepare('SELECT COUNT(*) AS n FROM global_accounts WHERE invited_by=?').bind(a.id).first();return reply({username:a.username,invite:a.invite_code,referrals:c.n})}return reply({error:'not found'},404)}catch{return reply({error:'unavailable'},503)}}};
