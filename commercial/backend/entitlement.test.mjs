import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildWorker} from './worker.mjs';
import {PRODUCT,ORIGIN,sha,verifiedState,seal,unseal} from './entitlement.mjs';
const secret='a'.repeat(64),other='b'.repeat(64);
const account=await sha(secret);
const active={externalAccountIdentifiers:{obfuscatedExternalAccountId:account},subscriptionState:'SUBSCRIPTION_STATE_ACTIVE',acknowledgementState:'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',lineItems:[{productId:PRODUCT,offerDetails:{basePlanId:'monthly'},expiryTime:'2099-01-01T00:00:00Z'}]};
const token='test-token-long-1234';
const state=(over={})=>({...active,...over});
function setup(lookup=async()=>active,ack=async()=>{}){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const MEMBERS={prepare(sql){return {bind(...args){return {execute(){return sqlite.prepare(sql).run(...args)},async run(){return sqlite.prepare(sql).run(...args)},async first(){return sqlite.prepare(sql).get(...args)},async all(){return {results:sqlite.prepare(sql).all(...args)}}}}}},async batch(stmts){sqlite.exec('BEGIN');try{const result=stmts.map(s=>s.execute());sqlite.exec('COMMIT');return result;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 let calls=0;
 const env={SAFETY_ENABLED:'true',REPORT_ENCRYPTION_KEY:btoa('y'.repeat(32)),REPORT_ADMIN_TOKEN:'f'.repeat(64),BILLING_ENABLED:'true',MEMBERS,MEMBER_LIMIT:{limit:async()=>({success:true})},AI:{},TEAM_LIMIT:{},GOOGLE_SERVICE_ACCOUNT_EMAIL:'fake@example.test',GOOGLE_PRIVATE_KEY:'fake',TOKEN_ENCRYPTION_KEY:btoa('x'.repeat(32))};
 const worker=buildWorker({lookup,ack,delegate:{async fetch(req){calls++;assert.equal(req.headers.get('Authorization'),null);assert.equal(req.headers.get('Origin'),'https://miaofuteam-code.github.io');return new Response(JSON.stringify({success:true}))}}});
 const req=(path,method='GET',key=secret,body,origin=ORIGIN)=>worker.fetch(new Request('https://future.test'+path,{method,headers:{...(origin?{Origin:origin}:{}),...(key?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 return {req,env,get calls(){return calls},sqlite};
}
test('strict entitlement state, bound account, exact product, expiry, refunds and pending',()=>{
 assert.ok(verifiedState(active,account));
 for(const data of [state({subscriptionState:'SUBSCRIPTION_STATE_EXPIRED'}),state({subscriptionState:'SUBSCRIPTION_STATE_PENDING'}),state({subscriptionState:'SUBSCRIPTION_STATE_ON_HOLD'}),state({lineItems:[{productId:'fake',expiryTime:'2099-01-01T00:00:00Z'}]}),state({lineItems:[{productId:PRODUCT,offerDetails:{basePlanId:'monthly'},expiryTime:'2000-01-01T00:00:00Z'}]})])assert.equal(verifiedState(data,account),null);
 assert.equal(verifiedState(active,'wrong'),null);
});
test('disabled by default; unauthenticated and free calls denied; other account cannot claim',async()=>{
 const s=setup();s.env.BILLING_ENABLED='false';assert.equal((await s.req('/api/chat','POST',secret,{message:'hello'})).status,503);
 s.env.BILLING_ENABLED='true';assert.equal((await s.req('/api/chat','POST',null,{message:'hello'})).status,401);
 assert.equal((await s.req('/api/team','POST',secret,{message:'hello'})).status,403);
 assert.equal((await s.req('/membership/verify','POST',other,{purchaseToken:token})).status,403);
 assert.equal(s.calls,0);
});
test('verified member can call AI, daily allowance enforced, expiry revokes access',async()=>{
 let data=active;const s=setup(async()=>data);
 assert.equal((await s.req('/membership/verify','POST',secret,{purchaseToken:token})).status,200);
 const row=s.sqlite.prepare('SELECT * FROM members').get();assert.notEqual(row.token_cipher,token);assert.equal(row.account_id,account);
 for(let i=0;i<5;i++)assert.equal((await s.req('/api/team','POST',secret,{message:'test'})).status,200);
 assert.equal((await s.req('/api/chat','POST',secret,{message:'test'})).status,429);assert.equal(s.calls,5);
 data=state({subscriptionState:'SUBSCRIPTION_STATE_EXPIRED'});assert.equal((await s.req('/api/chat','POST',secret,{message:'test'})).status,403);
});
test('acknowledgement is required and failed Google validation locks access',async()=>{
 let data=state({acknowledgementState:'ACKNOWLEDGEMENT_STATE_PENDING'});let calls=0;
 const s=setup(async()=>data,async()=>{calls++;data=active});
 assert.equal((await s.req('/membership/verify','POST',secret,{purchaseToken:token})).status,200);assert.equal(calls,1);
 const unavailable=setup(async()=>{throw Error('unavailable')});
 assert.equal((await unavailable.req('/membership/verify','POST',secret,{purchaseToken:token})).status,503);
 assert.equal(unavailable.calls,0);
});
test('encrypted purchase tokens cannot be decrypted for another account',async()=>{const s=setup();const ciphertext=await seal(s.env,token,account);assert.equal(await unseal(s.env,ciphertext,account),token);await assert.rejects(unseal(s.env,ciphertext,'wrong'));});

test('test purchases are refused unless explicitly enabled, and safety configuration is required',async()=>{
 const s=setup(async()=>({...active,testPurchase:{}}));
 assert.equal((await s.req('/membership/verify','POST',secret,{purchaseToken:token})).status,403);
 s.env.ALLOW_TEST_PURCHASES='true';assert.equal((await s.req('/membership/verify','POST',secret,{purchaseToken:token})).status,200);
 assert.equal((await s.req('/membership/status')).status,200);
 s.env.ALLOW_TEST_PURCHASES='false';assert.equal((await (await s.req('/membership/status')).json()).tier,'free');
 s.env.SAFETY_ENABLED='false';assert.equal((await s.req('/membership/status')).status,503);
});
test('reports require consent, are encrypted, owner-bound, capped and reviewed only by administrator',async()=>{
 const s=setup();await s.req('/membership/verify','POST',secret,{purchaseToken:token});
 const body={category:'privacy',output:'review this text',consent:true};
 assert.equal((await s.req('/reports','POST',secret,{...body,consent:false})).status,400);
 assert.equal((await s.req('/reports','POST',other,body)).status,403);
 assert.equal((await s.req('/reports','POST',secret,{...body,output:'a'.repeat(1501)})).status,400);
 const first=await s.req('/reports','POST',secret,body);assert.equal(first.status,200);
 const id=(await first.json()).id;assert.ok(id);
 for(let i=0;i<4;i++)assert.equal((await s.req('/reports','POST',secret,body)).status,200);
 assert.equal((await s.req('/reports','POST',secret,body)).status,429);
 const row=s.sqlite.prepare('SELECT * FROM content_reports WHERE id=?').get(id);assert.ok(!row.payload_cipher.includes(body.output));
 assert.equal((await s.req('/admin/reports','GET',secret,undefined,null)).status,403);
 assert.equal((await s.req('/admin/reports','GET',s.env.REPORT_ADMIN_TOKEN)).status,403);
 const list=await (await s.req('/admin/reports','GET',s.env.REPORT_ADMIN_TOKEN,undefined,null)).json();
 assert.equal(list.reports.length,5);assert.equal(list.reports[0].output,body.output);assert.equal(list.reports[0].account_id,undefined);
 assert.equal((await s.req('/admin/reports/resolve','POST',s.env.REPORT_ADMIN_TOKEN,{id},null)).status,200);
 assert.equal(s.sqlite.prepare('SELECT COUNT(*) n FROM content_reports').get().n,4);
});
test('account deletion is authenticated, explicit, atomic, independent of billing and idempotent',async()=>{
 const s=setup();await s.req('/membership/verify','POST',secret,{purchaseToken:token});await s.req('/api/chat','POST',secret,{message:'hi'});
 await s.req('/reports','POST',secret,{category:'other',output:'test',consent:true});
 const body={confirm:'DELETE_ACCOUNT',subscriptionUnderstood:true};
 assert.equal((await s.req('/account/delete','POST',null,body)).status,401);
 assert.equal((await s.req('/account/delete','POST',secret,{})).status,400);
 s.env.BILLING_ENABLED='false';const admin=s.env.REPORT_ADMIN_TOKEN;delete s.env.REPORT_ADMIN_TOKEN;
 const deleted=await s.req('/account/delete','POST',secret,body,'https://miaofuteam-code.github.io');assert.equal(deleted.status,200);assert.equal(deleted.headers.get('Access-Control-Allow-Origin'),'https://miaofuteam-code.github.io');assert.deepEqual(await deleted.json(),{deleted:true,subscriptionCancelled:false});
 for(const table of ['members','daily_usage','content_reports'])assert.equal(s.sqlite.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
 const row=s.sqlite.prepare('SELECT * FROM deleted_accounts').get();
 assert.equal(row.account_id,account);
 assert.equal((await s.req('/account/delete','POST',secret,body)).status,200);
 assert.equal(s.sqlite.prepare('SELECT * FROM deleted_accounts').get().expires_at,row.expires_at);
 s.env.BILLING_ENABLED='true';s.env.REPORT_ADMIN_TOKEN=admin;assert.equal((await s.req('/membership/verify','POST',secret,{purchaseToken:token})).status,410);
 assert.equal((await s.req('/reports','POST',secret,{category:'other',output:'test',consent:true})).status,410);
 assert.equal((await s.req('/membership/status','GET',secret,undefined,'https://miaofuteam-code.github.io')).status,403);
 assert.throws(()=>s.sqlite.prepare('INSERT INTO members VALUES(?,?,?)').run(account,'hash','cipher'),/account deleted/);
});
test('in-flight purchase verification cannot re-create deleted account',async()=>{
 let release;const waiting=new Promise(r=>release=r);let entered;const enteredPromise=new Promise(r=>entered=r);
 const s=setup(async()=>{entered();await waiting;return active});
 const verification=s.req('/membership/verify','POST',secret,{purchaseToken:token});await enteredPromise;
 assert.equal((await s.req('/account/delete','POST',secret,{confirm:'DELETE_ACCOUNT',subscriptionUnderstood:true})).status,200);
 release();assert.equal((await verification).status,503);assert.equal(s.sqlite.prepare('SELECT COUNT(*) n FROM members').get().n,0);
});
test('retention cleanup removes expired report/tombstone and old usage but leaves current rows',async()=>{
 const s=setup();await s.req('/membership/verify','POST',secret,{purchaseToken:token});
 const now=Date.now();
 await s.req('/reports','POST',secret,{category:'other',output:'old report',consent:true});
 s.sqlite.prepare('UPDATE content_reports SET expires_at=?').run(now-1);
 s.sqlite.prepare('INSERT INTO deleted_accounts VALUES(?,?)').run('old',now-1);
 s.sqlite.prepare('INSERT INTO daily_usage VALUES(?,?,?)').run(account,'2000-01-01',1);
 await buildWorker().scheduled({},s.env);
 for(const table of ['content_reports','deleted_accounts','daily_usage'])assert.equal(s.sqlite.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
 assert.equal(s.sqlite.prepare('SELECT COUNT(*) n FROM members').get().n,1);
});
