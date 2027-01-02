import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker, {trafficRequest,trafficResult} from '../commercial/global-account/worker.mjs';

const read = name => readFileSync(new URL('../commercial/global-account/'+name,import.meta.url),'utf8');
const origin='https://miaofuteam-code.github.io';
const user={username:'Example_1',password:'test-only-password'};
const admin='d'.repeat(64);
function setup(t) {
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec(read('schema.sql'));
  const db={
    prepare(query) {
      const stmt=sql.prepare(query);
      let args=[];
      return {
        bind(...values){ args=values;return this },
        first:()=>stmt.get(...args),
        run:()=>stmt.run(...args),
        all:()=>({results:stmt.all(...args)})
      };
    },
    batch(writes){
      sql.exec('BEGIN');
      try {
        const results=writes.map(w=>w.run());
        sql.exec('COMMIT');
        return results;
      } catch(e){sql.exec('ROLLBACK');throw e}
    }
  };
  const env={...JSON.parse(read('wrangler.jsonc')).vars,ACCOUNTS:db,
    ADMIN_TOKEN:admin,ACCOUNT_LIMIT:{limit:async()=>({success:true})}};
  async function send(path,body,token,from=origin) {
    const headers={Origin:from,'Content-Type':'application/json'};
    if(token)headers.Authorization='Bearer '+token;
    const req=new Request('https://local.invalid/'+path,{method:body?'POST':'GET',
      headers,body:body?JSON.stringify(body):undefined});
    const r=await worker.fetch(req,env);
    assert.equal(r.headers.get('Cache-Control'),'no-store');
    assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);
    return {code:r.status,...await r.json()};
  }
  return {sql,env,send};
}
test('published settings keep accounts closed with a healthy schema',async t=>{
  const {send,env,sql}=setup(t);
  assert.equal(env.GLOBAL_ACCOUNTS_ENABLED,'false');
  assert.deepEqual(await send('health'),{code:200,database:true,ready:false,registrationEnabled:false});
  assert.equal((await send('register',user)).code,503);
  assert.equal((await send('login',user)).code,503);
  assert.equal((await send('admin/stats',null,admin)).code,503);
  assert.equal((await send('health',null,null,'https://elsewhere.invalid')).code,403);
  sql.exec('DROP TABLE global_daily');
  assert.equal((await send('health')).code,503);
  delete env.ACCOUNT_LIMIT;
  assert.equal((await send('health')).ready,false);
});
test('diagnostic requires admin, stays rate limited, never enables accounts',async t=>{
  const {env,send}=setup(t);
  assert.equal((await send('security-check',{})).code,401);
  assert.deepEqual(await send('security-check',{},admin),
    {code:200,passwordHash:true,iterations:600000,registrationEnabled:false});
  env.ACCOUNT_LIMIT.limit=()=>({success:false});
  assert.equal((await send('security-check',{},admin)).code,429);
  env.GLOBAL_ACCOUNTS_ENABLED='true';
  assert.equal((await send('login',user)).code,429);
});
test('registration, duplicate, referral, login, logout, expiry and admin totals',async t=>{
  const {env,send,sql}=setup(t);
  env.GLOBAL_ACCOUNTS_ENABLED='true';
  assert.equal((await send('health')).ready,true);
  const first=await send('register',user);
  assert.equal(first.code,200);
  assert.equal(first.username,'example_1');
  assert.match(first.token,/^[a-f0-9]{64}$/);
  assert.notEqual(sql.prepare('SELECT password_hash FROM global_accounts').get().password_hash,user.password);
  assert.notEqual(sql.prepare('SELECT token_hash FROM global_sessions').get().token_hash,first.token);
  assert.equal((await send('register',{...user,username:'example_1'})).code,409);
  assert.equal((await send('register',{...user,username:'second',invite:first.invite})).code,200);
  assert.equal((await send('me',null,first.token)).referrals,1);
  assert.equal((await send('login',{...user,password:'incorrect-password'})).code,401);
  assert.equal((await send('logout',{},first.token)).ok,true);
  assert.equal((await send('me',null,first.token)).code,401);
  const login=await send('login',user);
  assert.equal(login.code,200);
  assert.notEqual(login.token,first.token);
  assert.equal((await send('admin/stats',null,login.token)).code,401);
  const stats=await send('admin/stats',null,admin);
  assert.deepEqual([stats.accounts,stats.referrals,stats.accountsWithValidSessions],[2,1,2]);
  assert.equal(stats.daily.reduce((sum,row)=>sum+row.count,0),3);
  sql.exec('UPDATE global_sessions SET expires_at=0');
  assert.equal((await send('me',null,login.token)).code,401);
  assert.equal((await send('admin/stats',null,admin)).accountsWithValidSessions,0);
});
test('invalid requests and interrupted writes leave no incomplete accounts',async t=>{
  const {env,send,sql}=setup(t);
  env.GLOBAL_ACCOUNTS_ENABLED='true';
  assert.equal((await send('register',{...user,password:'tiny'})).code,400);
  assert.equal((await send('register',{...user,invite:'a'.repeat(24)})).code,400);
  assert.equal((await send('register',{...user,password:'z'.repeat(4100)})).code,413);
  sql.exec("CREATE TRIGGER fail_session BEFORE INSERT ON global_sessions BEGIN SELECT RAISE(ABORT,'test rollback'); END");
  assert.equal((await send('register',user)).code,503);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM global_accounts').get().n,0);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM global_daily').get().n,0);
});

test('growth is admin-only even when accounts closed; UTC daily counts and no writes',async t=>{
  const {send,env,sql}=setup(t);
  const today=Math.floor(Date.now()/86400000)*86400000, yesterday=today-86400000, day=new Date(yesterday).toISOString().slice(0,10);
  sql.prepare("INSERT INTO global_daily VALUES(?,?,?)").run(day,'registration',2);
  sql.prepare("INSERT INTO global_daily VALUES(?,?,?)").run(day,'login',3);
  sql.prepare("INSERT INTO global_accounts VALUES(?,?,?,?,?,?,?)").run('parent','parent_user','h','s','parent-invite',null,yesterday-1000);
  sql.prepare("INSERT INTO global_accounts VALUES(?,?,?,?,?,?,?)").run('child','child_user','h','s','child-invite','parent',yesterday+1000);
  assert.equal((await send('admin/growth')).code,401);
  assert.equal((await send('admin/growth',null,'e'.repeat(64))).code,401);
  assert.equal((await send('admin/growth',null,admin,'https://elsewhere.invalid')).code,403);
  const result=await send('admin/growth',null,admin);
  assert.equal(result.code,200);assert.equal(result.registrationEnabled,false);assert.equal(result.daily.length,28);
  assert.deepEqual(result.daily.at(-1),{day,registrations:2,logins:3,referrals:1});assert.equal(result.daily[0].registrations,0);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM global_accounts').get().n,2);
  assert.equal((await send('register',user)).code,503);
  env.ACCOUNT_LIMIT.limit=()=>({success:false});assert.equal((await send('admin/growth',null,admin)).code,429);
});

test('traffic query stays scoped, empty means unknown, invalid upstream denied',async t=>{
 const {send,env}=setup(t);assert.equal((await send('analytics-health')).configured,false);assert.equal((await send('admin/traffic')).code,401);assert.equal((await send('admin/traffic',null,admin)).code,503);
 const cfg={accountTag:'a'.repeat(32),siteTag:'b'.repeat(32),token:'c'.repeat(40)};const q=trafficRequest(cfg,Date.UTC(2027,0,15));
 assert.equal(q.periods.previous.from,'2027-01-01');assert.equal(q.periods.current.to,'2027-01-14');assert.equal(q.variables.previous.AND.at(-1).OR.length,20);assert.ok(q.variables.previous.AND.some(x=>x.bot===0));
 const payload={data:{viewer:{accounts:[{previous:[],current:[{count:5,dimensions:{requestPath:'/future-x-ai/campaign/tiktok.html'}},{count:0,dimensions:{requestPath:'/future-x-ai/campaign/launch-tiktok.html'}}]}]}}};
 const res=trafficResult(payload,q.periods);assert.equal(res.previous.rows.tiktok.landing,null);assert.equal(res.current.rows.tiktok.landing,5);assert.equal(res.current.rows.tiktok.intent,0);
 assert.throws(()=>trafficResult({...payload,errors:[{}]},q.periods));assert.throws(()=>trafficResult({data:{viewer:{accounts:[{previous:[],current:[{count:3,dimensions:{requestPath:'/private'}}]}]}}},q.periods));
 env.FX_CF_ANALYTICS_CONFIG=JSON.stringify(cfg);assert.equal((await send('analytics-health')).configured,true);assert.equal((await send('admin/traffic',null,'e'.repeat(64))).code,401);
 const original=globalThis.fetch;try{globalThis.fetch=async(url,opts)=>{assert.equal(url,'https://api.cloudflare.com/client/v4/graphql');assert.equal(opts.headers.Authorization,'Bearer '+cfg.token);assert.equal(opts.redirect,'error');return new Response(JSON.stringify(payload))};const a=await send('admin/traffic',null,admin);assert.equal(a.code,200);assert.equal(a.current.rows.tiktok.landing,5);}finally{globalThis.fetch=original;}
});
