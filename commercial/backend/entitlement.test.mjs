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
 const MEMBERS={prepare(sql){return {bind(...args){return {async run(){return sqlite.prepare(sql).run(...args)},async first(){return sqlite.prepare(sql).get(...args)}}}}}};
 let calls=0;
 const env={BILLING_ENABLED:'true',MEMBERS,MEMBER_LIMIT:{limit:async()=>({success:true})},AI:{},TEAM_LIMIT:{},GOOGLE_SERVICE_ACCOUNT_EMAIL:'fake@example.test',GOOGLE_PRIVATE_KEY:'fake',TOKEN_ENCRYPTION_KEY:btoa('x'.repeat(32))};
 const worker=buildWorker({lookup,ack,delegate:{async fetch(req){calls++;assert.equal(req.headers.get('Authorization'),null);assert.equal(req.headers.get('Origin'),'https://miaofuteam-code.github.io');return new Response(JSON.stringify({success:true}))}}});
 const req=(path,method='GET',key=secret,body)=>worker.fetch(new Request('https://future.test'+path,{method,headers:{Origin:ORIGIN,...(key?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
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
