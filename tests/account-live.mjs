import assert from 'node:assert/strict';
import {appendFileSync} from 'node:fs';

const origin='https://miaofuteam-code.github.io';
async function health(url){
  const r=await fetch(url,{headers:{Origin:origin},redirect:'error',signal:AbortSignal.timeout(15000)});
  assert.equal(r.status,200);
  assert.equal(r.headers.get('access-control-allow-origin'),origin);
  return r.json();
}
const core=await health('https://future-x-ai-core.miaofuteam.workers.dev/');
assert.equal(core.status,'online');
assert.equal(core.engine,'Cloudflare Workers AI');
const account=await health('https://future-x-global-account.miaofuteam.workers.dev/health');
assert.equal(account.database,true);
assert.equal(account.registrationEnabled,false);
assert.equal(account.ready,false);
const result='Live GET checks passed. AI endpoint online, account tables visible, registration closed. No inference or account write requested.';
console.log(result);
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,result+'\n\n');
