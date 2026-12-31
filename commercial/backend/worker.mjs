import legacy from "../../backend/worker.js";
import { PRODUCT,ORIGIN,DAILY_LIMIT,accountSecret,sha,verifiedState,seal,unseal,configured,googleSubscription,acknowledge } from "./entitlement.mjs";
const headers={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Vary":"Origin"};
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers});
const disabled=()=>json({error:"Commercial billing is not configured. No purchase is enabled."},503);
const locked=()=>json({error:"Google Play Pro membership required / 需要有效会员"},403);
const aiPaths=new Set(["/api/chat","/api/vision","/api/team"]);
async function smallBody(request){const reader=request.body?.getReader();if(!reader)return null;let size=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();throw Error("too large")}parts.push(value)}const bytes=new Uint8Array(size);let i=0;for(const p of parts){bytes.set(p,i);i+=p.length}return JSON.parse(new TextDecoder().decode(bytes))}
export function buildWorker({lookup=googleSubscription,ack=acknowledge,delegate=legacy}={}){
 return {async fetch(request,env){
 const url=new URL(request.url),origin=request.headers.get("Origin"),path=url.pathname;
 if(origin&&origin!==ORIGIN)return json({error:"Origin not allowed"},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(path==="/"&&request.method==="GET")return json({name:"FUTURE X AI Commercial",version:"6.0.0",status:env.AI?"online":"binding_missing",engine:"Cloudflare Workers AI",team:{enabled:!!env.TEAM_LIMIT},billing:{enabled:configured(env),product:PRODUCT}},env.AI?200:503);
 if(path==="/membership/capabilities"&&request.method==="GET")return json({free:{publicPreview:true},pro:{purchaseConfigured:configured(env),requiresVerifiedSubscription:true},business:{enabled:false},authorization:"server-side",purchaseEnabled:false});
 if(!["/membership/status","/membership/verify"].includes(path)&&!aiPaths.has(path))return json({error:"Not found"},404);
 if((path==="/membership/status"&&request.method!=="GET")||(path!=="/membership/status"&&request.method!=="POST"))return json({error:"Method not allowed"},405);
 if(!configured(env))return disabled();
 const secret=accountSecret(request);if(!secret)return json({error:"Membership account required"},401);
 const account=await sha(secret);
 try{
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const [a,b]=await Promise.all([env.MEMBER_LIMIT.limit({key:"a:"+account}),env.MEMBER_LIMIT.limit({key:"ip:"+ip})]);if(!a.success||!b.success)return json({error:"Too many requests"},429);
  if(path==="/membership/verify"){
   let body;try{body=await smallBody(request)}catch{return json({error:"Invalid request"},400)}
   const token=body?.purchaseToken;
   if(typeof token!=="string"||token.length<10||token.length>4096||! /^[A-Za-z0-9._~+/=-]+$/.test(token))return json({error:"Invalid purchase token"},400);
   const state=verifiedState(await lookup(env,token),account);if(!state)return locked();
   const hash=await sha(token),cipher=await seal(env,token,account);
   // Unique purchase hash and Google account binding prevent claiming another account's purchase.
   await env.MEMBERS.prepare("INSERT INTO members(account_id,purchase_hash,token_cipher) VALUES(?,?,?) ON CONFLICT(account_id) DO UPDATE SET purchase_hash=excluded.purchase_hash,token_cipher=excluded.token_cipher").bind(account,hash,cipher).run();
   if(!state.acknowledged){await ack(env,token);const after=verifiedState(await lookup(env,token),account);if(!after?.acknowledged)return json({error:"Purchase acknowledgement pending; use Restore"},503);return json({tier:"pro",expiry:after.expiry})}
   return json({tier:"pro",expiry:state.expiry});
  }
  const rec=await env.MEMBERS.prepare("SELECT token_cipher FROM members WHERE account_id=?").bind(account).first();
  if(!rec)return path==="/membership/status"?json({tier:"free"}):locked();
  const token=await unseal(env,rec.token_cipher,account),state=verifiedState(await lookup(env,token),account);
  if(!state?.acknowledged)return path==="/membership/status"?json({tier:"free"}):locked();
  if(path==="/membership/status")return json({tier:"pro",expiry:state.expiry});
  // Charge the maximum specialist cost, even for failed requests. No automatic refunds or retry.
  const cost=path==="/api/team"?4:1, day=new Date().toISOString().slice(0,10);
  const quota=await env.MEMBERS.prepare("INSERT INTO daily_usage(account_id,day,used) VALUES(?,?,?) ON CONFLICT(account_id,day) DO UPDATE SET used=used+excluded.used WHERE used+excluded.used<=? RETURNING used").bind(account,day,cost,DAILY_LIMIT).first();
  if(!quota)return json({error:"Daily AI allowance exhausted"},429);
  const forwarded=new Headers(request.headers);forwarded.delete("Authorization");forwarded.set("Origin","https://miaofuteam-code.github.io");
  const response=await delegate.fetch(new Request(request,{headers:forwarded}),env);
  const out=new Headers(response.headers);for(const [k,v] of Object.entries(headers))out.set(k,v);
  return new Response(response.body,{status:response.status,headers:out});
 }catch{return json({error:"Membership verification unavailable; access remains locked"},503)}
 }};
}
export default buildWorker();
