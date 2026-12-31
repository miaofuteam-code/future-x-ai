import {seal,unseal,sha} from './entitlement.mjs';
export const WEB_ORIGIN="https://miaofuteam-code.github.io";
export const DAY=86400000, REPORT_TTL=30*DAY, TOMBSTONE_TTL=90*DAY;
export const categories=new Set(["harmful","privacy","misleading","other"]);
export const deletionReady=env=>env.SAFETY_ENABLED==="true"&&!!env.MEMBERS&&!!env.MEMBER_LIMIT;
export const safetyReady=env=>deletionReady(env)&&validKey(env.REPORT_ENCRYPTION_KEY)&&typeof env.REPORT_ADMIN_TOKEN==="string"&&/^[a-f0-9]{64}$/.test(env.REPORT_ADMIN_TOKEN);
function validKey(key){try{return typeof key==="string"&&atob(key).length===32}catch{return false}}
export async function tombstoned(db,account){return !!await db.prepare("SELECT account_id FROM deleted_accounts WHERE account_id=?").bind(account).first()}
export async function deleteAccount(db,account,now=Date.now()){
 // Idempotent: existing deletion does not extend retention. D1 batch is atomic.
 await db.batch([
  db.prepare("INSERT OR IGNORE INTO deleted_accounts(account_id,expires_at) VALUES(?,?)").bind(account,now+TOMBSTONE_TTL),
  db.prepare("DELETE FROM content_reports WHERE account_id=?").bind(account),
  db.prepare("DELETE FROM daily_usage WHERE account_id=?").bind(account),
  db.prepare("DELETE FROM members WHERE account_id=?").bind(account)
 ]);
}
export function validReport(b){
 return b&&b.consent===true&&categories.has(b.category)&&typeof b.output==="string"&&b.output.trim().length>0&&b.output.length<=1500&&new TextEncoder().encode(b.output).length<=6000;
}
const reportEnv=env=>({TOKEN_ENCRYPTION_KEY:env.REPORT_ENCRYPTION_KEY});
export async function addReport(env,account,body,now=Date.now()){
 const id=crypto.randomUUID(),cipher=await seal(reportEnv(env),body.output,account);
 const row=await env.MEMBERS.prepare("INSERT INTO content_reports(id,account_id,category,payload_cipher,created_at,expires_at) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM content_reports WHERE account_id=? AND created_at>=?)<5 RETURNING id").bind(id,account,body.category,cipher,now,now+REPORT_TTL,account,now-DAY).first();
 return row?.id||null;
}
export async function adminAuthorized(req,env){
 const supplied=req.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!supplied||!safetyReady(env))return false;
 const a=await sha(supplied),b=await sha(env.REPORT_ADMIN_TOKEN);
 let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}
export async function listReports(env,now=Date.now()){
 const rows=(await env.MEMBERS.prepare("SELECT id,account_id,category,payload_cipher,created_at FROM content_reports WHERE expires_at>? ORDER BY created_at ASC LIMIT 25").bind(now).all()).results||[];
 // Never return account hashes or raw credentials to the review client.
 return Promise.all(rows.map(async r=>({id:r.id,category:r.category,createdAt:r.created_at,output:await unseal(reportEnv(env),r.payload_cipher,r.account_id)})));
}
export async function purgeExpired(env,now=Date.now()){
 await env.MEMBERS.batch([
 env.MEMBERS.prepare("DELETE FROM content_reports WHERE expires_at<=?").bind(now),
 env.MEMBERS.prepare("DELETE FROM deleted_accounts WHERE expires_at<=?").bind(now),
 env.MEMBERS.prepare("DELETE FROM daily_usage WHERE day<?").bind(new Date(now-30*DAY).toISOString().slice(0,10))
 ]);
}
