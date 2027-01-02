import assert from 'node:assert/strict';
import {appendFileSync,readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {Miniflare} from 'miniflare';

const read=name=>readFileSync(new URL('../commercial/global-account/'+name,import.meta.url),'utf8');
const config=JSON.parse(read('wrangler.jsonc'));
assert.equal(config.vars.GLOBAL_ACCOUNTS_ENABLED,'false');
const admin=randomBytes(32).toString('hex');
const source=read('worker.mjs').replace('export default {','const app = {');
// Only substitute the rate limiter. All database and password operations run in workerd.
const mf=new Miniflare({
  modules:true,compatibilityDate:config.compatibility_date,
  d1Databases:{ACCOUNTS:'temporary-accounts'},d1Persist:false,
  bindings:{ADMIN_TOKEN:admin},
  script:source+`
    export default {
      fetch(req,env){
        return app.fetch(req,{...env,
          GLOBAL_ACCOUNTS_ENABLED:req.headers.get('x-test-enabled')==='yes'?'true':'false',
          ACCOUNT_LIMIT:{limit:async()=>({success:true})}
        });
      }
    };`
});
function report(message){
  console.log(message);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,message+'\n\n');
}
async function run(path,status,body,token,enabled=true){
  const headers={Origin:'https://miaofuteam-code.github.io','x-test-enabled':enabled?'yes':'no'};
  if(token)headers.Authorization='Bearer '+token;
  if(body)headers['Content-Type']='application/json';
  const r=await mf.dispatchFetch('https://isolated.invalid/'+path,{
    headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined
  });
  assert.equal(r.status,status,path+' returned HTTP '+r.status);
  return r.json();
}
try{
  const db=await mf.getD1Database('ACCOUNTS');
  for(const stmt of read('schema.sql').split(';').filter(x=>x.trim()))await db.prepare(stmt).run();
  const closed=await run('health',200,null,null,false);
  assert.equal(closed.database,true);
  assert.equal(closed.ready,false);
  const test={username:'sample1',password:randomBytes(18).toString('hex')};
  await run('register',503,test,null,false);
  await run('security-check',401,{},null,false);
  report('Isolated D1 schema loaded. Registration closed and administrator access checked.');
  await run('admin/growth',401,null,null,false);
  assert.equal((await run('analytics-health',200,null,null,false)).configured,false);
  await run('admin/traffic',401,null,null,false);
  await run('admin/traffic',503,null,admin,false);
  const lastDay=new Date(Math.floor(Date.now()/86400000)*86400000-86400000).toISOString().slice(0,10);
  await db.prepare('INSERT INTO global_daily VALUES(?,?,?)').bind(lastDay,'login',4).run();
  const growth=await run('admin/growth',200,null,admin,false);
  assert.equal(growth.registrationEnabled,false);
  assert.equal(growth.daily.length,28);
  assert.equal(growth.daily.at(-1).day,lastDay);
  assert.equal(growth.daily.at(-1).logins,4);
  const diagnostic=await run('security-check',200,{},admin,false);
  assert.equal(diagnostic.passwordHash,true);
  assert.equal(diagnostic.iterations,600000);
  const first=await run('register',200,test);
  await run('register',409,test);
  await run('register',200,{...test,username:'sample2',invite:first.invite});
  assert.equal((await run('me',200,null,first.token)).referrals,1);
  await run('logout',200,{},first.token);
  await run('me',401,null,first.token);
  const second=await run('login',200,test);
  await run('admin/stats',401,null,second.token);
  const stats=await run('admin/stats',200,null,admin);
  assert.deepEqual([stats.accounts,stats.referrals],[2,1]);
  await db.prepare('UPDATE global_sessions SET expires_at=0').run();
  await run('me',401,null,second.token);
  report('Isolated workerd and D1 lifecycle passed. Hosted runtime limits and real rate limiting remain unverified.');
} finally {await mf.dispose()}
