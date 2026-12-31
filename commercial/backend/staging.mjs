import {ORIGIN,accountSecret,sha} from './entitlement.mjs';
import {safetyReady,adminAuthorized,validReport,addReport,listReports,purgeExpired,tombstoned,deleteAccount} from './privacy.mjs';
import {createPilotInvite,listPilotInvites,revokePilotInvite,redeemPilotInvite} from './staging-pilot.mjs';
import {ADMIN_HTML} from './staging-admin.mjs';
const ID=/^[a-f0-9]{64}$/;
const paths=new Set(['/api/chat','/api/vision','/api/team']);
const ready=e=>e.STAGING_ENABLED==='true'&&e.BILLING_ENABLED==='false'&&e.ALLOW_TEST_PURCHASES==='false'&&safetyReady(e);
const tier=(row,now)=>!row||row.disabled?null:row.tier==='pro'&&row.expiry>now?'pro':'free';
async function body(req,max=8192){
 const reader=req.body?.getReader();if(!reader)throw Error('body');
 const chunks=[];let n=0;
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw Error('body')}chunks.push(value)}
 const bytes=new Uint8Array(n);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length}
 return JSON.parse(new TextDecoder().decode(bytes));
}
export function buildStaging({delegate=null,now=()=>Date.now()}={}){
 return {async scheduled(event,env){if(!ready(env))return;await purgeExpired(env,now());await env.MEMBERS.batch([env.MEMBERS.prepare('DELETE FROM staging_usage WHERE day<?').bind(new Date(now()-30*86400000).toISOString().slice(0,10)),env.MEMBERS.prepare('DELETE FROM staging_global WHERE day<?').bind(new Date(now()-30*86400000).toISOString().slice(0,10)),env.MEMBERS.prepare('DELETE FROM staging_usage_v2 WHERE day<?').bind(new Date(now()-30*86400000).toISOString().slice(0,10)),env.MEMBERS.prepare('DELETE FROM staging_global_v2 WHERE day<?').bind(new Date(now()-30*86400000).toISOString().slice(0,10))])},
 async fetch(req,env){
 const u=new URL(req.url),p=u.pathname,o=req.headers.get('Origin'),admin=p.startsWith('/admin/');
 const h={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 if(!admin)Object.assign(h,{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});
 const j=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:h});
 if(o&&o!==(admin?u.origin:ORIGIN))return j({error:'Origin not allowed'},403);
 if(!ready(env))return j({error:'Staging not configured; no payments or AI enabled'},503);
 if(req.method==='OPTIONS'&&!admin)return new Response(null,{status:204,headers:h});
 const real=env.TEST_AI_ENABLED==='true'&&!!env.AI&&!!delegate;
 if(p==='/'&&req.method==='GET')return j({name:'FUTURE X AI Phase 3 Test',version:'6.0.0',mode:'staging',status:'online',engine:real?'Cloudflare Workers AI':'Simulation only',test:{enabled:true,realAI:real,limits:{dailyAccount:10,dailyGlobal:20}},billing:{enabled:false},team:{enabled:real},privacy:{enabled:true}});
 if(p==='/admin'&&req.method==='GET')return new Response(ADMIN_HTML,{headers:{...h,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
 try{
 if(admin){
  if(!await adminAuthorized(req,env))return j({error:'Unauthorized'},403);
  if(!(await env.MEMBER_LIMIT.limit({key:'staging-admin'})).success)return j({error:'Rate limit'},429);
  if(p==='/admin/members'&&req.method==='GET')return j({members:(await env.MEMBERS.prepare('SELECT account_id,tier,expiry,disabled FROM staging_members ORDER BY account_id LIMIT 200').all()).results,test:true});
  if(p==='/admin/members'&&req.method==='POST'){
   const d=await body(req);if(!ID.test(d?.account||'')||!['free','pro','disabled'].includes(d.tier)||await tombstoned(env.MEMBERS,d.account))return j({error:'Invalid or deleted account'},400);
   const expiry=d.tier==='pro'?now()+7*86400000:0;
   await env.MEMBERS.prepare('INSERT INTO staging_members(account_id,tier,expiry,disabled) VALUES(?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET tier=excluded.tier,expiry=excluded.expiry,disabled=excluded.disabled').bind(d.account,d.tier==='pro'?'pro':'free',expiry,d.tier==='disabled'?1:0).run();
   return j({ok:true,test:true,expiry});
  }
  if(p==='/admin/pilot-invites'&&req.method==='GET')return j({invites:await listPilotInvites(env.MEMBERS,now()),limit:5,test:true});
  if(p==='/admin/pilot-invites'&&req.method==='POST'){
   const d=await body(req);if(d?.confirm!=='CREATE_ONE_PILOT_INVITE')return j({error:'Explicit confirmation required'},400);
   const invite=await createPilotInvite(env.MEMBERS,now());
   return invite?j(invite,201):j({error:'Pilot capacity reached'},409);
  }
  if(p==='/admin/pilot-invites/revoke'&&req.method==='POST'){
   const d=await body(req);return await revokePilotInvite(env.MEMBERS,d?.id)?j({ok:true,test:true}):j({error:'Unused invitation not found'},409);
  }
  if(p==='/admin/reports'&&req.method==='GET')return j({reports:await listReports(env,now())});
  if(p==='/admin/reports/resolve'&&req.method==='POST'){const d=await body(req);if(!/^[a-f0-9-]{36}$/.test(d?.id||''))return j({error:'Invalid report'},400);await env.MEMBERS.prepare('DELETE FROM content_reports WHERE id=?').bind(d.id).run();return j({ok:true});}
  return j({error:'Not found'},404);
 }
 if(p==='/membership/verify')return j({error:'No purchases in staging'},403);
 if(!['/membership/status','/membership/pilot','/account/delete','/reports'].includes(p)&&!paths.has(p))return j({error:'Not found'},404);
 if(req.method!==(p==='/membership/status'?'GET':'POST'))return j({error:'Method not allowed'},405);
 const secret=accountSecret(req);if(!secret)return j({error:'Account required'},401);
 const account=await sha(secret);
 if(!(await env.MEMBER_LIMIT.limit({key:'stage-a:'+account})).success||!(await env.MEMBER_LIMIT.limit({key:'stage-ip:'+(req.headers.get('CF-Connecting-IP')||'unknown')})).success)return j({error:'Rate limit'},429);
 const db=env.MEMBERS;
 if(p==='/account/delete'){
  const d=await body(req);if(d?.confirm!=='DELETE_ACCOUNT'||d.subscriptionUnderstood!==true)return j({error:'Explicit confirmation required'},400);
  // Foreign keys and triggers remove staging records atomically with the Phase 2 deletion.
  await deleteAccount(db,account,now());return j({deleted:true,subscriptionCancelled:false,test:true});
 }
 if(await tombstoned(db,account))return j({error:'Account deleted'},410);
 if(p==='/membership/pilot'){
  const d=await body(req);
  const grant=await redeemPilotInvite(db,account,d?.code,now());
  return grant?j(grant):j({error:'Invitation unavailable or account already enrolled',test:true},409);
 }
 const row=await db.prepare('SELECT tier,expiry,disabled FROM staging_members WHERE account_id=?').bind(account).first();
 const t=tier(row,now());
 if(!t)return j({error:'Test account not enrolled or disabled',test:true},403);
 if(p==='/membership/status')return j({tier:t,expiry:t==='pro'?row.expiry:null,test:true,realAI:real,limits:{dailyAccount:10,dailyGlobal:20}});
 if(p==='/reports'){const d=await body(req);if(!validReport(d))return j({error:'Invalid report'},400);const id=await addReport(env,account,d,now());return id?j({received:true,id}):j({error:'Report limit'},429)}
 if(t!=='pro')return j({error:'Test Pro required; free local tools remain available',test:true},403);
 if(!real){
  if(p!=='/api/chat')return j({error:'Real AI disabled; only simulated chat is available',test:true},503);
  const d=await body(req,32000);if(typeof d?.message!=='string'||!d.message.trim()||d.message.length>2000)return j({error:'Invalid message'},400);
  return j({success:true,reply:'【测试模拟 · 非真实 AI 回覆】Pro 会员权限已通过服务器验证。',test:true,simulated:true});
 }
 // Reserve per-account and global allowance atomically. The ledger triggers
 // increment the global counter only when the account reservation succeeds.
 // An exhausted account must never drain the allowance of other test users.
 const cost=p==='/api/team'?4:1,day=new Date(now()).toISOString().slice(0,10);
 const per=await db.prepare('INSERT INTO staging_usage_v2(account_id,day,used) SELECT ?,?,? WHERE COALESCE((SELECT used FROM staging_global WHERE day=?),0)+COALESCE((SELECT used FROM staging_global_v2 WHERE day=?),0)+?<=20 AND COALESCE((SELECT used FROM staging_usage WHERE account_id=? AND day=?),0)+?<=10 ON CONFLICT(account_id,day) DO UPDATE SET used=used+excluded.used WHERE used+excluded.used+COALESCE((SELECT used FROM staging_usage WHERE account_id=excluded.account_id AND day=excluded.day),0)<=10 RETURNING used').bind(account,day,cost,day,day,cost,account,day,cost).first();
 if(!per)return j({error:'Account or global AI test quota exhausted'},429);
 const forward=new Headers(req.headers);forward.delete('Authorization');forward.set('Origin','https://miaofuteam-code.github.io');
 const result=await delegate.fetch(new Request(req,{headers:forward}),env);
 const after=await db.prepare('SELECT tier,expiry,disabled FROM staging_members WHERE account_id=?').bind(account).first();
 if(await tombstoned(db,account)||tier(after,now())!=='pro')return j({error:'Test access revoked'},403);
 return new Response(result.body,{status:result.status,headers:h});
 }catch{return j({error:'Test service unavailable or invalid request'},503)}
 }};
}
