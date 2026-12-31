import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildStaging} from './staging.mjs';
import {sha} from './entitlement.mjs';
const folder=new URL('.',import.meta.url);
test('one-time private pilot invites, independent schema and real entry authorization/quota',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 for(const file of ['schema.sql','staging-schema.sql','staging-quota-v2.sql','staging-pilot.sql','staging-pilot.sql'])sqlite.exec(readFileSync(new URL(file,folder),'utf8'));
 const db={prepare(sql){return {bind(...args){const st=sqlite.prepare(sql);return {first:async()=>st.get(...args)||null,run:async()=>st.run(...args),all:async()=>({results:st.all(...args)})}},all:async()=>({results:sqlite.prepare(sql).all()})}},async batch(statements){sqlite.exec('BEGIN');try{for(const s of statements)await s.run();sqlite.exec('COMMIT')}catch(e){sqlite.exec('ROLLBACK');throw e}}};
 const key=n=>n.toString(16).padStart(64,'0'),admin=key(100),a=key(1),b=key(2),old=key(3),gone=key(4);
 const clockStart=Date.now();let clock=clockStart,calls=0;
 const worker=buildStaging({now:()=>clock,delegate:{async fetch(){calls++;return Response.json({success:true,reply:'real'})}}});
 const env={STAGING_ENABLED:'true',BILLING_ENABLED:'false',ALLOW_TEST_PURCHASES:'false',SAFETY_ENABLED:'true',TEST_AI_ENABLED:'true',AI:{},REPORT_ADMIN_TOKEN:admin,REPORT_ENCRYPTION_KEY:btoa('x'.repeat(32)),MEMBERS:db,MEMBER_LIMIT:{limit:async()=>({success:true})}};
 async function req(path,key,data,origin){return worker.fetch(new Request('https://test.example'+path,{method:data===undefined?'GET':'POST',headers:{...(key?{Authorization:'Bearer '+key}:{}),...(origin?{Origin:origin}:{}),'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)}),env)}
 const make=()=>req('/admin/pilot-invites',admin,{confirm:'CREATE_ONE_PILOT_INVITE'});
 const redeem=(account,code)=>req('/membership/pilot',account,{code});
 assert.equal((await req('/admin/pilot-invites')).status,403);
 assert.equal((await req('/admin/pilot-invites',a,{confirm:'CREATE_ONE_PILOT_INVITE'})).status,403);
 assert.equal((await req('/admin/pilot-invites',admin,{})).status,400);
 assert.equal((await req('/admin/pilot-invites',admin,undefined,'https://evil.example')).status,403);
 assert.equal((await req('/membership/pilot',undefined,{code:'a'.repeat(48)})).status,401);
 assert.equal((await req('/membership/status',a)).status,403);
 const invites=await Promise.all(Array.from({length:5},()=>make()));
 assert.ok(invites.every(r=>r.status===201));
 const grants=await Promise.all(invites.map(r=>r.json()));
 assert.ok(grants.every(g=>/^[a-f0-9]{48}$/.test(g.code)));
 assert.equal(new Set(grants.map(x=>x.code)).size,5);
 assert.equal((await make()).status,409);
 const listing=await (await req('/admin/pilot-invites',admin)).json();
 assert.equal(listing.invites.length,5);
 for(const grant of grants){assert.ok(!JSON.stringify(listing).includes(grant.code));}
 const raw=sqlite.prepare('SELECT * FROM staging_pilot_invites WHERE id=?').get(grants[0].id);
 assert.equal(raw.code_hash,await sha(grants[0].code));
 assert.ok(!JSON.stringify(raw).includes(grants[0].code));
 // Same code raced by two accounts: one and only one grant.
 const outcomes=await Promise.all([redeem(a,grants[0].code),redeem(b,grants[0].code)]);
 assert.deepEqual(outcomes.map(x=>x.status).sort(),[200,409]);
 const winner=outcomes[0].status===200?a:b,loser=winner===a?b:a;
 const state=await (await req('/membership/status',winner)).json();
 assert.equal(state.tier,'pro');assert.equal(state.expiry,clock+7*86400000);
 assert.equal((await redeem(winner,grants[1].code)).status,409);
 // Old and deleted accounts cannot be overwritten/reactivated.
 await req('/admin/members',admin,{account:await sha(old),tier:'free'});
 assert.equal((await redeem(old,grants[1].code)).status,409);
 assert.equal((await req('/account/delete',gone,{confirm:'DELETE_ACCOUNT',subscriptionUnderstood:true})).status,200);
 assert.equal((await redeem(gone,grants[1].code)).status,410);
 assert.equal((await make()).status,409); // redeemed live pilot still occupies a slot
 assert.equal((await req('/admin/pilot-invites/revoke',admin,{id:grants[0].id})).status,409);
 assert.equal((await req('/admin/pilot-invites/revoke',admin,{id:grants[1].id})).status,200);
 assert.equal((await redeem(loser,grants[1].code)).status,409);
 const replacement=await (await make()).json();
 assert.equal((await make()).status,409);
 assert.equal((await redeem(loser,replacement.code)).status,200);
 // Existing per-account and global quota remains enforced for invitees.
 for(let i=0;i<10;i++)assert.equal((await req('/api/chat',winner,{message:'hi'})).status,200);
 assert.equal((await req('/api/chat',winner,{message:'hi'})).status,429);
 for(let i=0;i<10;i++)assert.equal((await req('/api/chat',loser,{message:'hi'})).status,200);
 assert.equal(calls,20);
 assert.equal((await req('/api/chat',loser,{message:'hi'})).status,429);
 assert.equal((await req('/membership/verify',winner,{purchaseToken:'fake'})).status,403);
 clock+=86400000;
 assert.equal((await redeem(key(5),grants[2].code)).status,409);
 assert.equal((await make()).status,201);
 assert.equal((await req('/account/delete',winner,{confirm:'DELETE_ACCOUNT',subscriptionUnderstood:true})).status,200);
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM staging_pilot_invites WHERE redeemed_account=?').get(await sha(winner)).n,0);
 assert.equal((await redeem(key(6),grants[0].code)).status,409);
 clock=clockStart+7*86400000;
 assert.equal((await (await req('/membership/status',loser)).json()).tier,'free');
 assert.equal((await req('/api/chat',loser,{message:'hi'})).status,403);
 env.BILLING_ENABLED='true';
 assert.equal((await make()).status,503);
 sqlite.close();
});
